package cl.duoc.dsy2205.users.service;

import cl.duoc.dsy2205.users.repository.PasswordRecoveryRepository;
import cl.duoc.dsy2205.users.repository.PasswordRecoveryRepository.Account;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PasswordRecoveryService {
    private static final Logger LOG = LoggerFactory.getLogger(PasswordRecoveryService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PasswordRecoveryRepository recovery;
    private final PasswordEncoder passwords;
    private final ObjectProvider<JavaMailSender> mail;
    private final String sender;
    private final String frontendUrl;

    public PasswordRecoveryService(
        PasswordRecoveryRepository recovery, PasswordEncoder passwords, ObjectProvider<JavaMailSender> mail,
        @Value("${app.recovery.sender}") String sender, @Value("${app.recovery.frontend-url}") String frontendUrl
    ) {
        this.recovery = recovery;
        this.passwords = passwords;
        this.mail = mail;
        this.sender = sender;
        this.frontendUrl = frontendUrl.replaceFirst("/+$", "");
    }

    public void request(String email) {
        JavaMailSender mailSender = mail.getIfAvailable();
        if (mailSender == null || sender.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "El correo de recuperación no está disponible.");
        }
        recovery.findActiveByEmail(email.toLowerCase(Locale.ROOT))
            .ifPresent(account -> sendLink(account, mailSender));
    }

    public void reset(String token, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña supera el límite de 72 bytes.");
        }
        String tokenHash = hash(token);
        Account account = recovery.findByToken(tokenHash, Instant.now())
            .filter(current -> contextHash(current).equals(current.resetContextHash()))
            .orElseThrow(PasswordRecoveryService::invalidLink);
        if (!recovery.consume(account, tokenHash, passwords.encode(password), Instant.now())) {
            throw invalidLink();
        }
    }

    private void sendLink(Account account, JavaMailSender mailSender) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String tokenHash = hash(token);
        if (!recovery.issue(account, tokenHash, contextHash(account), Instant.now().plus(15, ChronoUnit.MINUTES))) {
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(sender);
        message.setTo(account.email());
        message.setSubject("Restablece tu contraseña de Nexo");
        message.setText("Abre este enlace para elegir una nueva contraseña:\n\n"
            + frontendUrl + "/reset-password#" + token
            + "\n\nEl enlace vence en 15 minutos y se puede usar una sola vez.");
        try {
            mailSender.send(message);
        } catch (MailException exception) {
            recovery.cancel(tokenHash);
            LOG.warn("No se pudo enviar el correo de recuperación ({})", exception.getClass().getSimpleName());
        }
    }

    private static ResponseStatusException invalidLink() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "El enlace ya no es válido.");
    }

    private static String contextHash(Account account) {
        return hash(account.email() + "\n" + account.passwordHash());
    }

    private static String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 no disponible", exception);
        }
    }
}

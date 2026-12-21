package cl.duoc.dsy2205.users.service;

import cl.duoc.dsy2205.users.repository.PasswordRecoveryRepository;
import cl.duoc.dsy2205.users.repository.PasswordRecoveryRepository.Account;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordRecoveryServiceTest {
    @Mock PasswordRecoveryRepository repository;
    @Mock PasswordEncoder passwords;
    @Mock ObjectProvider<JavaMailSender> mailProvider;
    @Mock JavaMailSender mail;
    PasswordRecoveryService service;
    final Account account = new Account(1L, "ana@example.test", "hash", null);

    @BeforeEach
    void setUp() {
        service = new PasswordRecoveryService(repository, passwords, mailProvider, "nexo@example.test", "http://localhost:4200/");
    }

    @Test
    void sendsOneTimeTokenAndStoresOnlyItsHash() throws Exception {
        when(mailProvider.getIfAvailable()).thenReturn(mail);
        when(repository.findActiveByEmail(account.email())).thenReturn(Optional.of(account));
        when(repository.issue(eq(account), anyString(), anyString(), any())).thenReturn(true);
        Instant before = Instant.now();
        service.request("ANA@EXAMPLE.TEST");
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(account.email());
        String token = message.getValue().getText().split("/reset-password#")[1].split("\\s")[0];
        assertThat(token).matches("[A-Za-z0-9_-]{43}");
        var expiry = ArgumentCaptor.forClass(Instant.class);
        verify(repository).issue(eq(account), eq(hash(token)), eq(hash(account.email()+"\n"+account.passwordHash())), expiry.capture());
        assertThat(expiry.getValue()).isBetween(before.plusSeconds(900), Instant.now().plusSeconds(900));
    }

    @Test
    void ignoresUnknownAccountAndActiveRecovery() {
        when(mailProvider.getIfAvailable()).thenReturn(mail);
        service.request("unknown@example.test");
        when(repository.findActiveByEmail(account.email())).thenReturn(Optional.of(account));
        service.request(account.email());
        verifyNoInteractions(mail);
    }

    @Test
    void cancelsTokenOnMailFailure() {
        when(mailProvider.getIfAvailable()).thenReturn(mail);
        when(repository.findActiveByEmail(account.email())).thenReturn(Optional.of(account));
        when(repository.issue(eq(account), anyString(), anyString(), any())).thenReturn(true);
        doThrow(new MailSendException("offline")).when(mail).send(any(SimpleMailMessage.class));
        service.request(account.email());
        var hash = ArgumentCaptor.forClass(String.class);
        verify(repository).issue(eq(account), hash.capture(), anyString(), any());
        verify(repository).cancel(hash.getValue());
    }

    @Test
    void rejectsMissingMailConfiguration() {
        assertThatThrownBy(() -> service.request(account.email())).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
        when(mailProvider.getIfAvailable()).thenReturn(mail);
        var unconfigured = new PasswordRecoveryService(repository, passwords, mailProvider, "", "http://localhost");
        assertThatThrownBy(() -> unconfigured.request(account.email())).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void resetsPasswordOnceAndRejectsExpiredOrChangedContext() throws Exception {
        String token = "a".repeat(43);
        String hash = hash(token);
        Account eligible = new Account(1L, account.email(), account.passwordHash(), hash(account.email()+"\n"+account.passwordHash()));
        when(repository.findByToken(eq(hash), any())).thenReturn(Optional.of(eligible), Optional.empty(), Optional.of(account), Optional.of(eligible));
        when(passwords.encode("Password!123")).thenReturn("new-hash");
        when(repository.consume(eq(eligible), eq(hash), eq("new-hash"), any())).thenReturn(true, false);
        service.reset(token, "Password!123");
        for(int i=0;i<3;i++) {
            assertThatThrownBy(() -> service.reset(token, "Password!123")).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        }
        verify(repository, times(2)).consume(eq(eligible), eq(hash), eq("new-hash"), any());
    }

    @Test
    void rejectsPasswordBeyondBcryptByteLimit() {
        assertThatThrownBy(() -> service.reset("a".repeat(43), "é".repeat(40))).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(repository, passwords);
    }

    private static String hash(String value) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    }
}

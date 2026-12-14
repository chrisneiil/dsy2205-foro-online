package cl.duoc.dsy2205.users.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PasswordRecoveryRepository {
    private final JdbcTemplate jdbc;

    public PasswordRecoveryRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Account> findActiveByEmail(String email) {
        List<Account> matches = jdbc.query("""
            SELECT ID, EMAIL, PASSWORD_HASH, RESET_CONTEXT_HASH FROM FORUM_USERS
            WHERE LOWER(EMAIL) = ? AND ACTIVE = 1
            """, PasswordRecoveryRepository::mapAccount, email);
        return matches.size() == 1 ? Optional.of(matches.get(0)) : Optional.empty();
    }

    public Optional<Account> findByToken(String tokenHash, Instant now) {
        return jdbc.query("""
            SELECT ID, EMAIL, PASSWORD_HASH, RESET_CONTEXT_HASH FROM FORUM_USERS
            WHERE RESET_TOKEN_HASH = ? AND RESET_EXPIRES_AT > ? AND ACTIVE = 1
            """, PasswordRecoveryRepository::mapAccount, tokenHash, Timestamp.from(now)).stream().findFirst();
    }

    public boolean issue(Account account, String tokenHash, String contextHash, Instant expiry) {
        return jdbc.update("""
            UPDATE FORUM_USERS SET RESET_TOKEN_HASH = ?, RESET_CONTEXT_HASH = ?, RESET_EXPIRES_AT = ?
            WHERE ID = ? AND ACTIVE = 1 AND EMAIL = ? AND PASSWORD_HASH = ?
              AND (RESET_EXPIRES_AT IS NULL OR RESET_EXPIRES_AT <= ? OR RESET_CONTEXT_HASH <> ?)
            """, tokenHash, contextHash, Timestamp.from(expiry), account.id(), account.email(),
            account.passwordHash(), Timestamp.from(expiry.minus(1, ChronoUnit.MINUTES)), contextHash) == 1;
    }

    public boolean consume(Account account, String tokenHash, String newHash, Instant now) {
        return jdbc.update("""
            UPDATE FORUM_USERS SET PASSWORD_HASH = ?, RESET_TOKEN_HASH = NULL,
                RESET_CONTEXT_HASH = NULL, RESET_EXPIRES_AT = NULL
            WHERE ID = ? AND ACTIVE = 1 AND EMAIL = ? AND PASSWORD_HASH = ?
              AND RESET_TOKEN_HASH = ? AND RESET_EXPIRES_AT > ?
            """, newHash, account.id(), account.email(), account.passwordHash(),
            tokenHash, Timestamp.from(now)) == 1;
    }

    public void cancel(String tokenHash) {
        jdbc.update("""
            UPDATE FORUM_USERS SET RESET_TOKEN_HASH = NULL, RESET_CONTEXT_HASH = NULL, RESET_EXPIRES_AT = NULL
            WHERE RESET_TOKEN_HASH = ?
            """, tokenHash);
    }

    private static Account mapAccount(ResultSet row, int index) throws SQLException {
        return new Account(row.getLong("ID"), row.getString("EMAIL"), row.getString("PASSWORD_HASH"),
            row.getString("RESET_CONTEXT_HASH"));
    }

    public record Account(long id, String email, String passwordHash, String resetContextHash) {}
}

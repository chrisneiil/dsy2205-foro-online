package cl.duoc.dsy2205.users.repository;

import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;
import org.junit.jupiter.api.AfterEach;
import static org.assertj.core.api.Assertions.*;

class PasswordRecoveryRepositoryTest {
    EmbeddedDatabase database;
    JdbcTemplate jdbc;
    PasswordRecoveryRepository repository;

    @BeforeEach
    void setUp() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2).build();
        jdbc = new JdbcTemplate(database);
        jdbc.execute("""
            CREATE TABLE FORUM_USERS (ID BIGINT PRIMARY KEY, EMAIL VARCHAR(120),
            PASSWORD_HASH VARCHAR(100), ACTIVE INT, RESET_TOKEN_HASH VARCHAR(64),
            RESET_CONTEXT_HASH VARCHAR(64), RESET_EXPIRES_AT TIMESTAMP)
            """);
        jdbc.update("INSERT INTO FORUM_USERS(ID,EMAIL,PASSWORD_HASH,ACTIVE) VALUES (1,'Ana@example.test','hash',1)");
        repository = new PasswordRecoveryRepository(jdbc);
    }

    @AfterEach void close() { database.shutdown(); }

    @Test
    void issuesConsumesAndRejectsReuse() {
        var account = repository.findActiveByEmail("ana@example.test").orElseThrow();
        assertThat(account.id()).isEqualTo(1);
        assertThat(repository.findActiveByEmail("missing@example.test")).isEmpty();
        Instant now = Instant.now();
        assertThat(repository.issue(account, "token", "context", now.plusSeconds(900))).isTrue();
        assertThat(repository.issue(account, "second", "context", now.plusSeconds(900))).isFalse();
        assertThat(repository.findByToken("token", now.plusSeconds(901))).isEmpty();
        var issued = repository.findByToken("token", now).orElseThrow();
        assertThat(issued.resetContextHash()).isEqualTo("context");
        assertThat(repository.consume(issued, "token", "new-hash", now)).isTrue();
        assertThat(repository.consume(issued, "token", "other", now)).isFalse();
        assertThat(repository.findByToken("token", now)).isEmpty();
        assertThat(repository.findActiveByEmail("ana@example.test").orElseThrow().passwordHash()).isEqualTo("new-hash");
    }

    @Test
    void cancelsOnlyMatchingTokenAndRejectsAmbiguousAccounts() {
        var account = repository.findActiveByEmail("ana@example.test").orElseThrow();
        repository.issue(account, "token", "context", Instant.now().plusSeconds(900));
        repository.cancel("different");
        assertThat(repository.findByToken("token", Instant.now())).isPresent();
        repository.cancel("token");
        assertThat(repository.findByToken("token", Instant.now())).isEmpty();
        jdbc.update("INSERT INTO FORUM_USERS(ID,EMAIL,PASSWORD_HASH,ACTIVE) VALUES (2,'ana@example.test','hash',1)");
        assertThat(repository.findActiveByEmail("ana@example.test")).isEmpty();
    }
}

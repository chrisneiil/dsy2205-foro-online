package cl.duoc.dsy2205.users.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.assertj.core.api.Assertions.*;

class UserSecurityTest {
    final SecurityConfig config = new SecurityConfig();

    @Test
    void signsAndDecodesJwtWithRoleAndExpiration() {
        var key = config.jwtKey("test-only-signing-key-at-least-32-characters");
        var tokens = new TokenService(config.jwtEncoder(key), 10);
        var jwt = config.jwtDecoder(key).decode(tokens.issue("ana","ADMIN"));
        assertThat(jwt.getSubject()).isEqualTo("ana");
        assertThat(jwt.getClaimAsString("role")).isEqualTo("ADMIN");
        assertThat(jwt.getExpiresAt()).isEqualTo(jwt.getIssuedAt().plusSeconds(tokens.getTtlSeconds()));
        assertThat(config.jwtAuthenticationConverter().convert(jwt).getAuthorities())
            .extracting("authority").containsExactly("ROLE_ADMIN");
        var noRole = Jwt.withTokenValue("test").header("alg","HS256").subject("ana").build();
        assertThat(config.jwtAuthenticationConverter().convert(noRole).getAuthorities()).isEmpty();
        assertThatThrownBy(() -> config.jwtKey("short")).isInstanceOf(IllegalArgumentException.class);
        var passwords = config.passwordEncoder();
        assertThat(passwords.matches("Password!123", passwords.encode("Password!123"))).isTrue();
    }
}

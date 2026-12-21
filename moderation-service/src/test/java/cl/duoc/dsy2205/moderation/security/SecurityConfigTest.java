package cl.duoc.dsy2205.moderation.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.assertj.core.api.Assertions.*;

class SecurityConfigTest {
    @Test
    void validatesKeyLengthAndMapsJwtAuthority() {
        var config = new SecurityConfig();
        assertThatThrownBy(() -> config.jwtKey("short")).isInstanceOf(IllegalArgumentException.class);
        var key = config.jwtKey("test-only-signing-key-at-least-32-characters");
        assertThat(key.getEncoded()).hasSizeGreaterThanOrEqualTo(32);
        assertThat(config.jwtDecoder(key)).isNotNull();
        var jwt = Jwt.withTokenValue("test").header("alg","HS256").subject("ana").claim("role","ADMIN").build();
        assertThat(config.jwtAuthenticationConverter().convert(jwt).getAuthorities()).extracting("authority").containsExactly("ROLE_ADMIN");
        var noRole = Jwt.withTokenValue("test").header("alg","HS256").subject("ana").build();
        assertThat(config.jwtAuthenticationConverter().convert(noRole).getAuthorities()).isEmpty();
    }
}

package com.swiftdispatch.auth.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JwtUtilTest {

    private static final String TEST_SECRET = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";
    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        jwtUtil = new JwtUtil(TEST_SECRET, 3600000L);
    }

    @Test
    @DisplayName("Should generate token with userId, email, and role claims and extract them accurately")
    void shouldGenerateAndExtractTokenClaims() {
        Long expectedUserId = 42L;
        String expectedEmail = "courier@swiftdispatch.com";
        String expectedRole = "COURIER";

        String token = jwtUtil.generateToken(expectedUserId, expectedEmail, expectedRole);

        assertThat(token).isNotBlank();
        assertThat(jwtUtil.validateToken(token)).isTrue();
        assertThat(jwtUtil.extractEmail(token)).isEqualTo(expectedEmail);
        assertThat(jwtUtil.extractUserId(token)).isEqualTo(expectedUserId);
        assertThat(jwtUtil.extractRole(token)).isEqualTo(expectedRole);
    }

    @Test
    @DisplayName("Should return false when validating tampered token")
    void shouldReturnFalseOnTamperedToken() {
        String token = jwtUtil.generateToken(1L, "user@test.com", "CUSTOMER");
        String tampered = token + "corrupted";

        assertThat(jwtUtil.validateToken(tampered)).isFalse();
    }
}

package com.swiftdispatch.auth.service;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.swiftdispatch.auth.entity.SecurityToken;
import com.swiftdispatch.auth.entity.TokenType;
import com.swiftdispatch.auth.exception.InvalidTokenException;
import com.swiftdispatch.auth.repository.SecurityTokenRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SecurityTokenServiceTest {

    @Mock
    private SecurityTokenRepository tokenRepository;

    private SecurityTokenService tokenService;

    @BeforeEach
    void setUp() {
        tokenService = new SecurityTokenService(tokenRepository, 24, 15);
    }

    @Test
    @DisplayName("Should generate 64-char hex token, invalidate old tokens, and store SHA-256 hash")
    void shouldGenerateAndSaveToken() {
        String rawToken = tokenService.generateAndSaveToken(101L, TokenType.EMAIL_VERIFICATION);

        assertThat(rawToken).hasSize(64);
        verify(tokenRepository).invalidateActiveTokens(eq(101L), eq(TokenType.EMAIL_VERIFICATION), any(LocalDateTime.class));

        ArgumentCaptor<SecurityToken> captor = ArgumentCaptor.forClass(SecurityToken.class);
        verify(tokenRepository).save(captor.capture());

        SecurityToken saved = captor.getValue();
        assertThat(saved.getUserId()).isEqualTo(101L);
        assertThat(saved.getTokenType()).isEqualTo(TokenType.EMAIL_VERIFICATION);
        assertThat(saved.getTokenHash()).isEqualTo(tokenService.hashToken(rawToken));
        assertThat(saved.getTokenHash()).isNotEqualTo(rawToken);
        assertThat(saved.getExpiresAt()).isAfter(LocalDateTime.now());
        assertThat(saved.isConsumed()).isFalse();
    }

    @Test
    @DisplayName("Should validate active token successfully")
    void shouldValidateActiveToken() {
        String rawToken = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        String tokenHash = tokenService.hashToken(rawToken);

        SecurityToken token = new SecurityToken(
                202L,
                tokenHash,
                TokenType.PASSWORD_RESET,
                LocalDateTime.now().plusMinutes(15)
        );

        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(token));

        SecurityToken validated = tokenService.validateToken(rawToken, TokenType.PASSWORD_RESET);
        assertThat(validated.getUserId()).isEqualTo(202L);
    }

    @Test
    @DisplayName("Should reject blank or null token")
    void shouldRejectBlankToken() {
        assertThatThrownBy(() -> tokenService.validateToken("", TokenType.EMAIL_VERIFICATION))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("Token is required");

        assertThatThrownBy(() -> tokenService.validateToken(null, TokenType.EMAIL_VERIFICATION))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("Token is required");
    }

    @Test
    @DisplayName("Should reject unknown token")
    void shouldRejectUnknownToken() {
        String rawToken = "unknownrawtoken12345678901234567890123456789012345678901234567890";
        String tokenHash = tokenService.hashToken(rawToken);

        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tokenService.validateToken(rawToken, TokenType.EMAIL_VERIFICATION))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("Invalid token provided");
    }

    @Test
    @DisplayName("Should reject token when purpose mismatches")
    void shouldRejectPurposeMismatch() {
        String rawToken = "purposetoken123456789012345678901234567890123456789012345678901234";
        String tokenHash = tokenService.hashToken(rawToken);

        SecurityToken token = new SecurityToken(
                303L,
                tokenHash,
                TokenType.EMAIL_VERIFICATION,
                LocalDateTime.now().plusHours(24)
        );

        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> tokenService.validateToken(rawToken, TokenType.PASSWORD_RESET))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("Token purpose mismatch");
    }

    @Test
    @DisplayName("Should reject expired token")
    void shouldRejectExpiredToken() {
        String rawToken = "expiredtoken1234567890123456789012345678901234567890123456789012345";
        String tokenHash = tokenService.hashToken(rawToken);

        SecurityToken token = new SecurityToken(
                404L,
                tokenHash,
                TokenType.PASSWORD_RESET,
                LocalDateTime.now().minusMinutes(5) // Expired 5 minutes ago
        );

        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> tokenService.validateToken(rawToken, TokenType.PASSWORD_RESET))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("This link has expired");
    }

    @Test
    @DisplayName("Should reject consumed token")
    void shouldRejectConsumedToken() {
        String rawToken = "consumedtoken12345678901234567890123456789012345678901234567890123";
        String tokenHash = tokenService.hashToken(rawToken);

        SecurityToken token = new SecurityToken(
                505L,
                tokenHash,
                TokenType.PASSWORD_RESET,
                LocalDateTime.now().plusMinutes(10)
        );
        token.markConsumed();

        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> tokenService.validateToken(rawToken, TokenType.PASSWORD_RESET))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("This link has already been used");
    }

    @Test
    @DisplayName("Should mark token consumed upon consumption")
    void shouldConsumeToken() {
        SecurityToken token = new SecurityToken(
                606L,
                "somehash",
                TokenType.EMAIL_VERIFICATION,
                LocalDateTime.now().plusHours(24)
        );

        tokenService.consumeToken(token);

        assertThat(token.isConsumed()).isTrue();
        assertThat(token.getConsumedAt()).isNotNull();
        verify(tokenRepository).save(token);
    }
}

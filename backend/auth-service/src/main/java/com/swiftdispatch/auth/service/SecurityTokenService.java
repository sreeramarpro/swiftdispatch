package com.swiftdispatch.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.auth.entity.SecurityToken;
import com.swiftdispatch.auth.entity.TokenType;
import com.swiftdispatch.auth.exception.InvalidTokenException;
import com.swiftdispatch.auth.repository.SecurityTokenRepository;

@Service
public class SecurityTokenService {

    private final SecurityTokenRepository repository;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.auth.verification-token-expiration-hours:24}")
    private int verificationTokenExpirationHours = 24;

    @Value("${app.auth.reset-token-expiration-minutes:15}")
    private int resetTokenExpirationMinutes = 15;

    @org.springframework.beans.factory.annotation.Autowired
    public SecurityTokenService(SecurityTokenRepository repository) {
        this.repository = repository;
    }

    public SecurityTokenService(SecurityTokenRepository repository, int verificationHours, int resetMinutes) {
        this.repository = repository;
        this.verificationTokenExpirationHours = verificationHours;
        this.resetTokenExpirationMinutes = resetMinutes;
    }

    @Transactional
    public String generateAndSaveToken(Long userId, TokenType tokenType) {
        // Invalidate any existing active tokens for this user and token type
        repository.invalidateActiveTokens(userId, tokenType, LocalDateTime.now());

        // Generate 32 cryptographically random bytes (256 bits of entropy)
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        String rawToken = HexFormat.of().formatHex(randomBytes);

        // Compute SHA-256 hash for secure storage
        String tokenHash = hashToken(rawToken);

        LocalDateTime expiresAt = switch (tokenType) {
            case EMAIL_VERIFICATION -> LocalDateTime.now().plusHours(verificationTokenExpirationHours);
            case PASSWORD_RESET -> LocalDateTime.now().plusMinutes(resetTokenExpirationMinutes);
        };

        SecurityToken securityToken = new SecurityToken(userId, tokenHash, tokenType, expiresAt);
        repository.save(securityToken);

        return rawToken;
    }

    public SecurityToken validateToken(String rawToken, TokenType expectedType) {
        if (rawToken == null || rawToken.trim().isEmpty()) {
            throw new InvalidTokenException("Token is required");
        }

        String tokenHash = hashToken(rawToken.trim());

        SecurityToken token = repository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new InvalidTokenException("Invalid token provided"));

        if (token.getTokenType() != expectedType) {
            throw new InvalidTokenException("Token purpose mismatch");
        }

        if (token.isConsumed()) {
            throw new InvalidTokenException("This link has already been used. Please request a new one.");
        }

        if (token.isExpired()) {
            throw new InvalidTokenException("This link has expired. Please request a new one.");
        }

        return token;
    }

    @Transactional
    public void consumeToken(SecurityToken token) {
        token.markConsumed();
        repository.save(token);
    }

    public String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }
}

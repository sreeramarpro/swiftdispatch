package com.swiftdispatch.auth.service;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.auth.dto.AuthResponse;
import com.swiftdispatch.auth.dto.ForgotPasswordRequest;
import com.swiftdispatch.auth.dto.GenericMessageResponse;
import com.swiftdispatch.auth.dto.RegisterRequest;
import com.swiftdispatch.auth.dto.ResendVerificationRequest;
import com.swiftdispatch.auth.dto.ResetPasswordRequest;
import com.swiftdispatch.auth.dto.UserResponse;
import com.swiftdispatch.auth.dto.VerifyEmailRequest;
import com.swiftdispatch.auth.dto.VerifyEmailResponse;
import com.swiftdispatch.auth.entity.SecurityToken;
import com.swiftdispatch.auth.entity.TokenType;
import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.exception.InvalidCredentialsException;
import com.swiftdispatch.auth.exception.InvalidTokenException;
import com.swiftdispatch.auth.exception.RateLimitExceededException;
import com.swiftdispatch.auth.repository.SecurityTokenRepository;
import com.swiftdispatch.auth.repository.UserRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AuthServiceRecoveryTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SecurityTokenRepository tokenRepository;

    @Autowired
    private SecurityTokenService tokenService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RateLimiterService rateLimiterService;

    @Autowired
    private com.swiftdispatch.auth.security.JwtUtil jwtUtil;

    @MockitoBean
    private EmailNotificationClient emailNotificationClient;

    @BeforeEach
    void setUp() {
        tokenRepository.deleteAll();
        userRepository.deleteAll();
        rateLimiterService.reset();
    }

    @Test
    @DisplayName("Registration: Customer account is created unverified and dispatches verification email")
    void shouldRegisterCustomerAsUnverifiedAndDispatchEmail() {
        RegisterRequest req = new RegisterRequest(
                "Verify Tester",
                "verify.test@example.com",
                "ValidPassword123!",
                "9876543210",
                "CUSTOMER"
        );

        UserResponse response = authService.register(req);

        assertThat(response.isEmailVerified()).isFalse();
        User persisted = userRepository.findByEmail("verify.test@example.com").orElseThrow();
        assertThat(persisted.isEmailVerified()).isFalse();

        // Verify email notification dispatch was invoked
        verify(emailNotificationClient).sendVerificationEmail(eq("verify.test@example.com"), eq("Verify Tester"), anyString());

        // Verify active verification token in repository
        List<SecurityToken> tokens = tokenRepository.findByUserIdAndTokenTypeAndConsumedAtIsNull(persisted.getId(), TokenType.EMAIL_VERIFICATION);
        assertThat(tokens).hasSize(1);
    }

    @Test
    @DisplayName("Email Verification: Valid token marks account verified and consumes token")
    void shouldVerifyEmailSuccessfully() {
        User user = new User();
        user.setName("Pending User");
        user.setEmail("pending@example.com");
        user.setPassword(passwordEncoder.encode("Pass123!"));
        user.setRole("CUSTOMER");
        user.setEmailVerified(false);
        user = userRepository.save(user);

        String rawToken = tokenService.generateAndSaveToken(user.getId(), TokenType.EMAIL_VERIFICATION);

        VerifyEmailResponse response = authService.verifyEmail(new VerifyEmailRequest(rawToken));
        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getMessage()).contains("verified successfully");
        assertThat(response.getToken()).isNotNull();
        assertThat(response.getUser()).isNotNull();
        assertThat(response.getUser().isEmailVerified()).isTrue();

        User updatedUser = userRepository.findById(user.getId()).orElseThrow();
        assertThat(updatedUser.isEmailVerified()).isTrue();

        // Token should now be consumed
        assertThatThrownBy(() -> authService.verifyEmail(new VerifyEmailRequest(rawToken)))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("already been used");
    }

    @Test
    @DisplayName("Resend Verification: Prevents user enumeration and invalidates old tokens")
    void shouldResendVerificationWithoutEnumeration() {
        User user = new User();
        user.setName("Resend User");
        user.setEmail("resend@example.com");
        user.setPassword(passwordEncoder.encode("Pass123!"));
        user.setRole("CUSTOMER");
        user.setEmailVerified(false);
        user = userRepository.save(user);

        String firstToken = tokenService.generateAndSaveToken(user.getId(), TokenType.EMAIL_VERIFICATION);

        // Resend for existing unverified user
        GenericMessageResponse res1 = authService.resendVerification(new ResendVerificationRequest("resend@example.com"));
        assertThat(res1.isSuccess()).isTrue();
        assertThat(res1.getMessage()).contains("If an unverified account exists");

        // First token is now invalidated
        assertThatThrownBy(() -> tokenService.validateToken(firstToken, TokenType.EMAIL_VERIFICATION))
                .isInstanceOf(InvalidTokenException.class);

        // Resend for non-existent email returns exact same message
        GenericMessageResponse res2 = authService.resendVerification(new ResendVerificationRequest("ghost@example.com"));
        assertThat(res2.isSuccess()).isTrue();
        assertThat(res2.getMessage()).isEqualTo(res1.getMessage());
    }

    @Test
    @DisplayName("Forgot & Reset Password: Complete recovery lifecycle and BCrypt update")
    void shouldCompletePasswordResetLifecycle() {
        User user = new User();
        user.setName("Forgot User");
        user.setEmail("forgot@example.com");
        user.setPassword(passwordEncoder.encode("OldPassword123!"));
        user.setRole("CUSTOMER");
        user.setEmailVerified(false);
        user = userRepository.save(user);

        // 1. Forgot password request (generic message returned)
        GenericMessageResponse forgotRes = authService.forgotPassword(new ForgotPasswordRequest("forgot@example.com"));
        assertThat(forgotRes.isSuccess()).isTrue();
        assertThat(forgotRes.getMessage()).contains("If an account exists");

        // Verify token was generated
        List<SecurityToken> tokens = tokenRepository.findByUserIdAndTokenTypeAndConsumedAtIsNull(user.getId(), TokenType.PASSWORD_RESET);
        assertThat(tokens).hasSize(1);

        // Generate known raw token for reset
        String rawToken = tokenService.generateAndSaveToken(user.getId(), TokenType.PASSWORD_RESET);

        // 2. Perform reset
        GenericMessageResponse resetRes = authService.resetPassword(new ResetPasswordRequest(rawToken, "NewSecurePassword456!"));
        assertThat(resetRes.isSuccess()).isTrue();
        assertThat(resetRes.getMessage()).contains("Password has been reset successfully");

        // 3. User email is verified and password hash updated
        User updated = userRepository.findById(user.getId()).orElseThrow();
        assertThat(updated.isEmailVerified()).isTrue();
        assertThat(passwordEncoder.matches("NewSecurePassword456!", updated.getPassword())).isTrue();
        assertThat(passwordEncoder.matches("OldPassword123!", updated.getPassword())).isFalse();

        // 4. Verify login with new password succeeds and old password fails
        AuthResponse loginRes = authService.login("forgot@example.com", "NewSecurePassword456!");
        assertThat(loginRes.getToken()).isNotBlank();
        assertThat(loginRes.getUser().isEmailVerified()).isTrue();

        assertThatThrownBy(() -> authService.login("forgot@example.com", "OldPassword123!"))
                .isInstanceOf(InvalidCredentialsException.class);

        // 5. Reused reset token is rejected
        assertThatThrownBy(() -> authService.resetPassword(new ResetPasswordRequest(rawToken, "AnotherPassword789!")))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("already been used");
    }

    @Test
    @DisplayName("Admin Recovery: Password reset on ADMIN account strictly preserves ADMIN role")
    void shouldPreserveAdminRoleDuringPasswordReset() {
        User admin = new User();
        admin.setName("System Administrator");
        admin.setEmail("admin@swiftdispatch.com");
        admin.setPassword(passwordEncoder.encode("PriorAdminSecret123!"));
        admin.setRole("ADMIN");
        admin.setEmailVerified(true);
        admin = userRepository.save(admin);

        String rawToken = tokenService.generateAndSaveToken(admin.getId(), TokenType.PASSWORD_RESET);

        GenericMessageResponse resetRes = authService.resetPassword(new ResetPasswordRequest(rawToken, "NewlySetAdminSecret456!"));
        assertThat(resetRes.isSuccess()).isTrue();

        User refreshedAdmin = userRepository.findById(admin.getId()).orElseThrow();
        assertThat(refreshedAdmin.getRole()).isEqualTo("ADMIN");
        assertThat(refreshedAdmin.isEmailVerified()).isTrue();
        assertThat(passwordEncoder.matches("NewlySetAdminSecret456!", refreshedAdmin.getPassword())).isTrue();

        // Login as admin
        AuthResponse loginRes = authService.login("admin@swiftdispatch.com", "NewlySetAdminSecret456!");
        assertThat(loginRes.getUser().getRole()).isEqualTo("ADMIN");
    }

    @Test
    @DisplayName("Forgot Password Enumeration Protection: Non-existent email returns same response")
    void shouldNotEnumerateAccountsOnForgotPassword() {
        GenericMessageResponse ghostRes = authService.forgotPassword(new ForgotPasswordRequest("nonexistent@example.com"));
        assertThat(ghostRes.isSuccess()).isTrue();
        assertThat(ghostRes.getMessage()).contains("If an account exists");
        verify(emailNotificationClient, never()).sendPasswordResetEmail(eq("nonexistent@example.com"), anyString(), anyString());
    }

    @Test
    @DisplayName("Rate Limiting: Exceeding request threshold throws RateLimitExceededException")
    void shouldEnforceRateLimiting() {
        String testEmail = "ratelimit@example.com";
        for (int i = 0; i < 5; i++) {
            authService.forgotPassword(new ForgotPasswordRequest(testEmail));
        }

        // 6th attempt within window must be rate limited
        assertThatThrownBy(() -> authService.forgotPassword(new ForgotPasswordRequest(testEmail)))
                .isInstanceOf(RateLimitExceededException.class)
                .hasMessageContaining("Too many requests");
    }

    @Test
    @DisplayName("Get Current User: Reflects live database emailVerified state and returns fresh token")
    void shouldGetCurrentUserProfileWithAuthoritativeEmailVerifiedState() {
        User user = new User();
        user.setName("Sync User");
        user.setEmail("sync@example.com");
        user.setPassword(passwordEncoder.encode("SecretPass123!"));
        user.setRole("CUSTOMER");
        user.setEmailVerified(false);
        user = userRepository.save(user);

        String staleToken = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getRole(), false);

        AuthResponse initialMe = authService.getCurrentUser("Bearer " + staleToken);
        assertThat(initialMe.getUser().isEmailVerified()).isFalse();

        // Simulate database state changing (e.g. verified on another device)
        user.setEmailVerified(true);
        userRepository.save(user);

        // Even with the old token, getCurrentUser queries the DB and returns true plus fresh token
        AuthResponse updatedMe = authService.getCurrentUser("Bearer " + staleToken);
        assertThat(updatedMe.getUser().isEmailVerified()).isTrue();
        assertThat(updatedMe.getToken()).isNotNull();
        assertThat(jwtUtil.extractEmailVerified(updatedMe.getToken())).isTrue();
    }
}

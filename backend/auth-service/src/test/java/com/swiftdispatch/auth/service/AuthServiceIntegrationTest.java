package com.swiftdispatch.auth.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.auth.dto.AuthResponse;
import com.swiftdispatch.auth.dto.RegisterRequest;
import com.swiftdispatch.auth.dto.UserResponse;
import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.exception.EmailAlreadyExistsException;
import com.swiftdispatch.auth.exception.InvalidCredentialsException;
import com.swiftdispatch.auth.repository.UserRepository;
import com.swiftdispatch.auth.security.JwtUtil;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AuthServiceIntegrationTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
    }

    @Test
    @DisplayName("Scenario 1 & 2: User registration persists in database with BCrypt hash and allows successful login")
    void shouldRegisterAndLoginSuccessfully() {
        RegisterRequest registerReq = new RegisterRequest(
                "Jane Doe",
                "jane.doe@example.com",
                "SecretPassword123!",
                "9876543210",
                "CUSTOMER"
        );

        UserResponse registered = authService.register(registerReq);
        assertThat(registered.getId()).isNotNull();
        assertThat(registered.getEmail()).isEqualTo("jane.doe@example.com");

        // Verify persistence directly in database
        User persisted = userRepository.findByEmail("jane.doe@example.com").orElse(null);
        assertThat(persisted).isNotNull();
        assertThat(persisted.getName()).isEqualTo("Jane Doe");
        // Verify password is NOT stored as plaintext
        assertThat(persisted.getPassword()).isNotEqualTo("SecretPassword123!");
        assertThat(passwordEncoder.matches("SecretPassword123!", persisted.getPassword())).isTrue();

        // Perform login
        AuthResponse authResponse = authService.login("jane.doe@example.com", "SecretPassword123!");
        assertThat(authResponse.getToken()).isNotBlank();
        assertThat(authResponse.getUser().getId()).isEqualTo(persisted.getId());
        assertThat(authResponse.getUser().getRole()).isEqualTo("CUSTOMER");

        // Verify JWT claims
        assertThat(jwtUtil.validateToken(authResponse.getToken())).isTrue();
        assertThat(jwtUtil.extractUserId(authResponse.getToken())).isEqualTo(persisted.getId());
        assertThat(jwtUtil.extractEmail(authResponse.getToken())).isEqualTo("jane.doe@example.com");
        assertThat(jwtUtil.extractRole(authResponse.getToken())).isEqualTo("CUSTOMER");
    }

    @Test
    @DisplayName("Scenario 1 (Duplicate): Registration with existing email throws EmailAlreadyExistsException")
    void shouldRejectDuplicateEmailRegistration() {
        RegisterRequest registerReq = new RegisterRequest(
                "First User",
                "duplicate@example.com",
                "Password123!",
                null,
                "CUSTOMER"
        );
        authService.register(registerReq);

        RegisterRequest duplicateReq = new RegisterRequest(
                "Second User",
                "duplicate@example.com",
                "AnotherPassword!",
                null,
                "CUSTOMER"
        );

        assertThatThrownBy(() -> authService.register(duplicateReq))
                .isInstanceOf(EmailAlreadyExistsException.class)
                .hasMessageContaining("duplicate@example.com");
    }

    @Test
    @DisplayName("Scenario 2 (Invalid Login): Login with wrong password throws InvalidCredentialsException")
    void shouldRejectLoginWithWrongPassword() {
        RegisterRequest registerReq = new RegisterRequest(
                "Alice",
                "alice@example.com",
                "CorrectPassword123!",
                null,
                "CUSTOMER"
        );
        authService.register(registerReq);

        assertThatThrownBy(() -> authService.login("alice@example.com", "WrongPassword!"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("Invalid email or password");
    }

    @Test
    @DisplayName("Security: Direct self-assignment of ADMIN role throws AccessDeniedException")
    void shouldRejectSelfAssignmentOfAdminRole() {
        RegisterRequest registerReq = new RegisterRequest(
                "Attacker",
                "attacker@example.com",
                "Password123!",
                null,
                "ADMIN"
        );

        assertThatThrownBy(() -> authService.register(registerReq))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class)
                .hasMessageContaining("Self-assignment of privileged role 'ADMIN' is prohibited");
    }
}

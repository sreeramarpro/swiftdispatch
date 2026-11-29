package com.swiftdispatch.auth.controller;

import java.util.Date;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.auth.dto.LoginRequest;
import com.swiftdispatch.auth.dto.RegisterRequest;
import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.repository.UserRepository;
import com.swiftdispatch.auth.security.JwtUtil;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class AuthControllerTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        userRepository.deleteAll();
    }

    private User createDatabaseUser(String email, String role) {
        User user = new User();
        user.setName("Test User " + role);
        user.setEmail(email.toLowerCase().trim());
        user.setPassword(passwordEncoder.encode("TestSecret123!"));
        user.setRole(role);
        return userRepository.save(user);
    }

    @Test
    @DisplayName("Should successfully register a new customer and return 201 Created")
    void shouldRegisterNewCustomer() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Alice Smith",
                "alice@example.com",
                "SecurePass123!",
                "+91 9988776655",
                "CUSTOMER"
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.name").value("Alice Smith"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"));
    }

    @Test
    @DisplayName("Public registration without role field must always produce a CUSTOMER account")
    void shouldProduceCustomerWhenRoleIsOmitted() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Public Customer",
                "public.cust@example.com",
                "SecurePass123!",
                null,
                null // role omitted
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("CUSTOMER"));
    }

    @Test
    @DisplayName("Should return 409 Conflict when attempting to register with an existing email")
    void shouldReturnConflictOnDuplicateEmail() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Duplicate User",
                "bob.duplicate@example.com",
                "SecurePass123!",
                "+91 9988776655",
                "CUSTOMER"
        );

        // First registration succeeds
        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Duplicate registration must return 409 Conflict
        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"));
    }

    @Test
    @DisplayName("Should return 400 Bad Request with validation errors on invalid registration payload")
    void shouldReturnBadRequestOnInvalidRegistration() throws Exception {
        RegisterRequest invalidRequest = new RegisterRequest(
                "", // empty name
                "not-an-email", // invalid email
                "123", // short password (< 6 chars)
                null,
                null
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors").isArray());
    }

    @Test
    @DisplayName("Should successfully login and return JWT token containing claims")
    void shouldLoginSuccessfully() throws Exception {
        String email = "carol@example.com";
        String password = "CarolPassword123!";

        RegisterRequest regRequest = new RegisterRequest(
                "Carol Danvers",
                email,
                password,
                "+91 9876543210",
                "CUSTOMER"
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regRequest)))
                .andExpect(status().isCreated());

        LoginRequest loginRequest = new LoginRequest(email, password);

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"));
    }

    @Test
    @DisplayName("Should return 401 Unauthorized on invalid login credentials")
    void shouldReturnUnauthorizedOnInvalidCredentials() throws Exception {
        LoginRequest loginRequest = new LoginRequest("nonexistent@example.com", "WrongPass123!");

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginRequest)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("Security: Unauthenticated public registration with ADMIN role must be rejected with 403 Forbidden")
    void shouldRejectPublicRegistrationWithPrivilegedAdminRole() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Attacker",
                "attacker.admin@example.com",
                "AttackPass123!",
                "+91 9999999999",
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value(containsString("Self-assignment of privileged role 'ADMIN' is prohibited")));
    }

    @Test
    @DisplayName("Security: Unauthenticated public registration with COURIER role must be rejected with 403 Forbidden")
    void shouldRejectPublicRegistrationWithPrivilegedCourierRole() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Attacker Courier",
                "attacker.courier@example.com",
                "AttackPass123!",
                "+91 9999999999",
                "COURIER"
        );

        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value(containsString("Self-assignment of privileged role 'COURIER' is prohibited")));
    }

    @Test
    @DisplayName("Security: Active registered administrator can provision privileged users")
    void shouldAllowAdminRegistrationByAuthenticatedAdmin() throws Exception {
        User admin = createDatabaseUser("active.admin@swiftdispatch.com", "ADMIN");
        String adminToken = jwtUtil.generateToken(admin.getId(), admin.getEmail(), "ADMIN");

        RegisterRequest request = new RegisterRequest(
                "New Privileged Admin",
                "new.admin@example.com",
                "AdminSecure123!",
                "+91 8888888888",
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.email").value("new.admin@example.com"));
    }

    @Test
    @DisplayName("Security: Reject privileged registration when administrator account was deleted from database")
    void shouldRejectPrivilegedRegistrationWhenAdminAccountDeleted() throws Exception {
        User admin = createDatabaseUser("deleted.admin@swiftdispatch.com", "ADMIN");
        String adminToken = jwtUtil.generateToken(admin.getId(), admin.getEmail(), "ADMIN");

        // Admin account deleted from database
        userRepository.delete(admin);

        RegisterRequest request = new RegisterRequest(
                "New Admin",
                "target.admin@example.com",
                "AdminSecure123!",
                null,
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(containsString("no longer exists in the system")));
    }

    @Test
    @DisplayName("Security: Reject privileged registration when administrator account was demoted to CUSTOMER")
    void shouldRejectPrivilegedRegistrationWhenAdminAccountDemoted() throws Exception {
        User admin = createDatabaseUser("demoted.admin@swiftdispatch.com", "ADMIN");
        String adminToken = jwtUtil.generateToken(admin.getId(), admin.getEmail(), "ADMIN");

        // Admin demoted to CUSTOMER
        admin.setRole("CUSTOMER");
        userRepository.save(admin);

        RegisterRequest request = new RegisterRequest(
                "New Admin",
                "target.admin2@example.com",
                "AdminSecure123!",
                null,
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(containsString("has been demoted or deactivated")));
    }

    @Test
    @DisplayName("Security: Reject privileged registration when token has expired")
    void shouldRejectPrivilegedRegistrationWithExpiredToken() throws Exception {
        User admin = createDatabaseUser("expired.admin@swiftdispatch.com", "ADMIN");

        // Manually craft expired token
        Date now = new Date();
        Date past = new Date(now.getTime() - 100000);
        String secret = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";
        var key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        String expiredToken = Jwts.builder()
                .subject(admin.getEmail())
                .issuedAt(new Date(past.getTime() - 100000))
                .expiration(past)
                .claim("userId", admin.getId())
                .claim("role", "ADMIN")
                .signWith(key)
                .compact();

        RegisterRequest request = new RegisterRequest(
                "New Admin",
                "target.expired@example.com",
                "AdminSecure123!",
                null,
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + expiredToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(containsString("Invalid, expired, or malformed authentication token")));
    }

    @Test
    @DisplayName("Security: Reject privileged registration when caller token belongs to CUSTOMER")
    void shouldRejectPrivilegedRegistrationWithNonAdminToken() throws Exception {
        User customer = createDatabaseUser("normal.customer@swiftdispatch.com", "CUSTOMER");
        String customerToken = jwtUtil.generateToken(customer.getId(), customer.getEmail(), "CUSTOMER");

        RegisterRequest request = new RegisterRequest(
                "Privileged Escalation",
                "escalated@example.com",
                "AdminSecure123!",
                null,
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(containsString("Caller token lacks administrative privileges")));
    }

    @Test
    @DisplayName("Security: Reject privileged registration when token signature is invalid")
    void shouldRejectPrivilegedRegistrationWithInvalidSignature() throws Exception {
        // Sign token with a different secret
        String differentSecret = "AnotherCompletelyDifferentSecretKeyMustBe256BitsLong123456";
        var foreignKey = Keys.hmacShaKeyFor(differentSecret.getBytes(StandardCharsets.UTF_8));
        String forgedToken = Jwts.builder()
                .subject("hacker@darkweb.io")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000))
                .claim("role", "ADMIN")
                .signWith(foreignKey)
                .compact();

        RegisterRequest request = new RegisterRequest(
                "Forged Admin",
                "forged@example.com",
                "AdminSecure123!",
                null,
                "ADMIN"
        );

        mockMvc.perform(post("/auth/register")
                        .header("Authorization", "Bearer " + forgedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(containsString("Invalid, expired, or malformed authentication token")));
    }

    @Test
    @DisplayName("GET /auth/me: Returns current user profile and reflects emailVerified state")
    void shouldReturnCurrentUserProfileViaGetMe() throws Exception {
        User unverifiedCustomer = new User();
        unverifiedCustomer.setName("Unverified Person");
        unverifiedCustomer.setEmail("unverified@example.com");
        unverifiedCustomer.setPassword(passwordEncoder.encode("Secret123!"));
        unverifiedCustomer.setRole("CUSTOMER");
        unverifiedCustomer.setEmailVerified(false);
        User saved = userRepository.save(unverifiedCustomer);

        String token = jwtUtil.generateToken(saved.getId(), saved.getEmail(), saved.getRole(), false);

        mockMvc.perform(get("/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("unverified@example.com"))
                .andExpect(jsonPath("$.user.emailVerified").value(false))
                .andExpect(jsonPath("$.token").isString());
    }

    @Test
    @DisplayName("GET /auth/me: Rejects unauthenticated request without valid Bearer token")
    void shouldRejectGetMeWithoutValidBearerToken() throws Exception {
        mockMvc.perform(get("/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/auth/me")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());
    }
}

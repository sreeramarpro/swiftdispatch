package com.swiftdispatch.auth.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.auth.dto.LoginRequest;
import com.swiftdispatch.auth.dto.RegisterRequest;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.swiftdispatch.auth.security.JwtUtil;

@SpringBootTest
@ActiveProfiles("test")
class AuthControllerTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private JwtUtil jwtUtil;

    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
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
    @DisplayName("Security: Authenticated administrator can provision users with privileged roles")
    void shouldAllowAdminRegistrationByAuthenticatedAdmin() throws Exception {
        String adminToken = jwtUtil.generateToken(999L, "system.admin@swiftdispatch.com", "ADMIN");

        RegisterRequest request = new RegisterRequest(
                "Authorized Admin",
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
}

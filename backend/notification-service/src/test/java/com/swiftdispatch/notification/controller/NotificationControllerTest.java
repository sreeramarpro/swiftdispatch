package com.swiftdispatch.notification.controller;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.notification.dto.CreateNotificationRequest;
import com.swiftdispatch.notification.entity.Notification;
import com.swiftdispatch.notification.repository.NotificationRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class NotificationControllerTest {

    private static final String TEST_SECRET = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private NotificationRepository notificationRepository;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private String userToken1;
    private String userToken2;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        notificationRepository.deleteAll();

        userToken1 = generateToken(101L, "user1@example.com", "CUSTOMER");
        userToken2 = generateToken(202L, "user2@example.com", "CUSTOMER");
    }

    private String generateToken(Long userId, String email, String role) {
        SecretKey key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        Date now = new Date();
        return Jwts.builder()
                .subject(email)
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 3600000))
                .signWith(key)
                .compact();
    }

    @Test
    @DisplayName("Should return 401 Unauthorized when missing Authorization header")
    void shouldReturnUnauthorizedWhenMissingAuth() throws Exception {
        mockMvc.perform(get("/notifications"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("Should create notification and return 201 Created")
    void shouldCreateNotificationSuccessfully() throws Exception {
        CreateNotificationRequest request = new CreateNotificationRequest(
                101L,
                "Shipment In Transit",
                "SD-48291 is currently moving through Maharashtra.",
                "tracking",
                "SD-48291"
        );

        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.userId").value(101))
                .andExpect(jsonPath("$.title").value("Shipment In Transit"))
                .andExpect(jsonPath("$.type").value("tracking"))
                .andExpect(jsonPath("$.read").value(false))
                .andExpect(jsonPath("$.trackingNumber").value("SD-48291"));
    }

    @Test
    @DisplayName("Should return 400 Bad Request on invalid notification creation payload")
    void shouldReturnBadRequestOnInvalidPayload() throws Exception {
        CreateNotificationRequest invalid = new CreateNotificationRequest(
                null, // missing userId
                "",   // empty title
                "",   // empty message
                "system",
                null
        );

        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors").isArray());
    }

    @Test
    @DisplayName("Should isolate notifications per user and prevent cross-user access")
    void shouldIsolateUserNotifications() throws Exception {
        // Create 1 notification for User 1
        CreateNotificationRequest req1 = new CreateNotificationRequest(
                101L, "User 1 Alert", "Alert for user 1", "alert", "SD-00001");
        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated());

        // Create 1 notification for User 2
        CreateNotificationRequest req2 = new CreateNotificationRequest(
                202L, "User 2 Alert", "Alert for user 2", "alert", "SD-00002");
        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated());

        // User 1 listing should contain ONLY User 1's notification
        mockMvc.perform(get("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(101))
                .andExpect(jsonPath("$[0].title").value("User 1 Alert"));

        // User 2 listing should contain ONLY User 2's notification
        mockMvc.perform(get("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(202))
                .andExpect(jsonPath("$[0].title").value("User 2 Alert"));
    }

    @Test
    @DisplayName("Should mark single notification as read and deny cross-user modification with 403 Forbidden")
    void shouldMarkAsReadAndEnforceOwnership() throws Exception {
        // Create notification for User 1
        CreateNotificationRequest req1 = new CreateNotificationRequest(
                101L, "User 1 Notification", "Test Message", "delivery", "SD-11111");
        String res = mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long notificationId = objectMapper.readTree(res).get("id").asLong();

        // User 2 attempts to mark User 1's notification as read -> 403 Forbidden
        mockMvc.perform(patch("/notifications/" + notificationId + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken2))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // User 1 marks own notification as read -> 200 OK
        mockMvc.perform(patch("/notifications/" + notificationId + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(notificationId))
                .andExpect(jsonPath("$.read").value(true));
    }

    @Test
    @DisplayName("Should mark all unread notifications as read for authenticated user")
    void shouldMarkAllNotificationsAsRead() throws Exception {
        // Create 2 notifications for User 1
        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateNotificationRequest(
                                101L, "Note 1", "Msg 1", "system", null))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateNotificationRequest(
                                101L, "Note 2", "Msg 2", "system", null))))
                .andExpect(status().isCreated());

        // Mark all as read
        mockMvc.perform(patch("/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updatedCount").value(2));

        // Verify all are read
        mockMvc.perform(get("/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].read").value(true))
                .andExpect(jsonPath("$[1].read").value(true));
    }
}

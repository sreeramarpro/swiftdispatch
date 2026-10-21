package com.swiftdispatch.tracking.controller;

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
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.mockito.Mockito;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.repository.TrackingRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class TrackingControllerTest {

    private static final String TEST_SECRET = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private TrackingRepository trackingRepository;

    @MockitoBean
    private ShipmentAssignmentValidator assignmentValidator;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private String courierToken;
    private String customerToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        trackingRepository.deleteAll();

        courierToken = generateToken(301L, "courier@swiftdispatch.com", "COURIER");
        customerToken = generateToken(101L, "customer@example.com", "CUSTOMER");

        Mockito.when(assignmentValidator.getAssignment("SD-48291"))
                .thenReturn(new ShipmentAssignment("SD-48291", 101L, 301L, "Courier 301", "In Transit", true, true));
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
    @DisplayName("Should allow public tracking query by tracking number without authentication")
    void shouldAllowPublicTrackingWithoutAuthentication() throws Exception {
        // Pre-populate a tracking event
        TrackingEvent event = new TrackingEvent();
        event.setTrackingNumber("SD-48291");
        event.setLocation("Mumbai Distribution Hub");
        event.setLatitude(19.076);
        event.setLongitude(72.8777);
        event.setStatus("In Transit");
        event.setTimestamp(java.time.LocalDateTime.now());
        trackingRepository.save(event);

        mockMvc.perform(get("/tracking/SD-48291"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackingNumber").value("SD-48291"))
                .andExpect(jsonPath("$.status").value("In Transit"))
                .andExpect(jsonPath("$.location").value("Mumbai Distribution Hub"))
                .andExpect(jsonPath("$.history", hasSize(1)));
    }

    @Test
    @DisplayName("Should reject tracking update with 401 Unauthorized when missing token")
    void shouldRejectUpdateWhenMissingToken() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-48291", 18.35, 78.2, "NH 65 · Telangana", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("Should reject tracking update with 403 Forbidden when requested by Customer")
    void shouldRejectUpdateFromCustomer() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-48291", 18.35, 78.2, "NH 65 · Telangana", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @DisplayName("Should allow tracking update with 201 Created when requested by Courier")
    void shouldAllowUpdateFromCourier() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-48291", 18.35, 78.2, "NH 65 · Telangana", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trackingNumber").value("SD-48291"))
                .andExpect(jsonPath("$.location").value("NH 65 · Telangana"))
                .andExpect(jsonPath("$.status").value("In Transit"));
    }

    @Test
    @DisplayName("Should return 400 Bad Request on invalid coordinates or blank location")
    void shouldReturnBadRequestOnInvalidCoordinates() throws Exception {
        UpdateTrackingRequest invalid = new UpdateTrackingRequest(
                "SD-48291",
                150.0, // Invalid latitude (> 90.0)
                200.0, // Invalid longitude (> 180.0)
                "",    // Blank location
                "In Transit"
        );

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors").isArray());
    }
}

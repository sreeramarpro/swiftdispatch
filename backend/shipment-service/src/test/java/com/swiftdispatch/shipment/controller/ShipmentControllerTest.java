package com.swiftdispatch.shipment.controller;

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
import com.swiftdispatch.shipment.dto.AssignCourierRequest;
import com.swiftdispatch.shipment.dto.CreateShipmentRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteRequest;
import com.swiftdispatch.shipment.dto.UpdateShipmentStatusRequest;
import com.swiftdispatch.shipment.entity.Shipment;
import com.swiftdispatch.shipment.repository.ShipmentRepository;

import java.time.LocalDate;
import java.time.ZoneId;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class ShipmentControllerTest {

    private static final String TEST_SECRET = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private ShipmentRepository shipmentRepository;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private String customerTokenA;
    private String customerTokenB;
    private String courierToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        shipmentRepository.deleteAll();

        customerTokenA = generateToken(101L, "customerA@example.com", "CUSTOMER");
        customerTokenB = generateToken(202L, "customerB@example.com", "CUSTOMER");
        courierToken = generateToken(303L, "courier@swiftdispatch.com", "COURIER");
        adminToken = generateToken(999L, "admin@swiftdispatch.com", "ADMIN");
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
    void shouldReturnUnauthorizedOnMissingAuth() throws Exception {
        mockMvc.perform(get("/shipments"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("Should successfully create shipment and stamp customerId from token")
    void shouldCreateShipmentSuccessfully() throws Exception {
        CreateShipmentRequest request = new CreateShipmentRequest(
                "Jane Doe",
                "Mumbai DC",
                "John Smith",
                "Hyderabad Depot",
                2.5
        );
        request.setSpeed("priority");
        request.setSenderPhone("+91 9876543210");
        request.setReceiverPhone("+91 9123456789");

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.trackingNumber", startsWith("SD-")))
                .andExpect(jsonPath("$.customerId").value(101))
                .andExpect(jsonPath("$.status").value("Processing"))
                .andExpect(jsonPath("$.speed").value("priority"))
                .andExpect(jsonPath("$.eta").value("Today, 8:00 PM"))
                .andExpect(jsonPath("$.progress").value(10));
    }

    @Test
    @DisplayName("Should return 400 Bad Request on invalid shipment fields")
    void shouldReturnBadRequestOnInvalidFields() throws Exception {
        CreateShipmentRequest invalid = new CreateShipmentRequest(
                "", // empty sender
                "", // empty origin
                "Recipient",
                "Destination",
                -5.0 // negative weight
        );

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors").isArray());
    }

    @Test
    @DisplayName("Should isolate customer shipments and prevent unauthorized cross-customer access")
    void shouldEnforceCustomerIsolation() throws Exception {
        // Customer A creates shipment
        CreateShipmentRequest reqA = new CreateShipmentRequest(
                "Customer A", "Origin A", "Receiver A", "Dest A", 1.0);
        String resA = mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long shipmentIdA = objectMapper.readTree(resA).get("id").asLong();

        // Customer A can view their own shipment
        mockMvc.perform(get("/shipments/" + shipmentIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(shipmentIdA));

        // Customer B cannot view Customer A's private shipment details -> 403 Forbidden
        mockMvc.perform(get("/shipments/" + shipmentIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenB))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Customer B listing should NOT contain Customer A's shipment
        mockMvc.perform(get("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Admin can view Customer A's shipment
        mockMvc.perform(get("/shipments/" + shipmentIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(shipmentIdA));
    }

    @Test
    @DisplayName("Should validate shipment status transitions and enforce role permissions")
    void shouldValidateStatusTransitionsAndRoles() throws Exception {
        // Create shipment for Customer A
        CreateShipmentRequest reqA = new CreateShipmentRequest(
                "Customer A", "Origin A", "Receiver A", "Dest A", 1.0);
        String resA = mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long shipmentId = objectMapper.readTree(resA).get("id").asLong();

        // Customer trying to update to 'Delivered' -> 403 Forbidden
        UpdateShipmentStatusRequest custDeliver = new UpdateShipmentStatusRequest("Delivered");
        mockMvc.perform(patch("/shipments/" + shipmentId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(custDeliver)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Courier updates status to 'In Transit' -> 200 OK
        UpdateShipmentStatusRequest inTransit = new UpdateShipmentStatusRequest("In Transit");
        mockMvc.perform(patch("/shipments/" + shipmentId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inTransit)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("In Transit"))
                .andExpect(jsonPath("$.progress").value(60));

        // Invalid transition: In Transit -> Processing -> 400 Bad Request
        UpdateShipmentStatusRequest invalidTransition = new UpdateShipmentStatusRequest("Processing");
        mockMvc.perform(patch("/shipments/" + shipmentId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidTransition)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("Should allow customer to cancel own shipment while in Processing status")
    void shouldAllowCustomerCancellationWhileProcessing() throws Exception {
        CreateShipmentRequest reqA = new CreateShipmentRequest(
                "Customer A", "Origin A", "Receiver A", "Dest A", 1.0);
        String resA = mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long shipmentId = objectMapper.readTree(resA).get("id").asLong();

        UpdateShipmentStatusRequest cancelReq = new UpdateShipmentStatusRequest("Cancelled");
        mockMvc.perform(patch("/shipments/" + shipmentId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cancelReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Cancelled"))
                .andExpect(jsonPath("$.progress").value(0));
    }

    @Test
    @DisplayName("Phase 6B REST: Admin can assign and unassign courier to shipment")
    void shouldAllowAdminToAssignCourierViaRest() throws Exception {
        CreateShipmentRequest reqA = new CreateShipmentRequest(
                "Customer A", "Origin A", "Receiver A", "Dest A", 1.0);
        String resA = mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long shipmentId = objectMapper.readTree(resA).get("id").asLong();
        String trackingNumber = objectMapper.readTree(resA).get("trackingNumber").asText();

        // Admin assigns courier 303L
        AssignCourierRequest assignReq = new AssignCourierRequest(303L, "Courier 303");
        mockMvc.perform(patch("/shipments/" + shipmentId + "/assign")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(assignReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(shipmentId))
                .andExpect(jsonPath("$.assignedCourierId").value(303))
                .andExpect(jsonPath("$.assignedCourierName").value("Courier 303"))
                .andExpect(jsonPath("$.assignedAt").isNotEmpty());

        // Internal assignment lookup with valid internal secret returns assigned details
        mockMvc.perform(get("/shipments/internal/assignment/" + trackingNumber)
                        .header("X-Internal-Secret", "mock-test-internal-service-secret"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackingNumber").value(trackingNumber))
                .andExpect(jsonPath("$.exists").value(true))
                .andExpect(jsonPath("$.eligible").value(true))
                .andExpect(jsonPath("$.assignedCourierId").value(303))
                .andExpect(jsonPath("$.assignedCourierName").value("Courier 303"));

        // Direct call to internal endpoint without secret is rejected with 403
        mockMvc.perform(get("/shipments/internal/assignment/" + trackingNumber))
                .andExpect(status().isForbidden());

        // Direct call with invalid secret is rejected with 403
        mockMvc.perform(get("/shipments/internal/assignment/" + trackingNumber)
                        .header("X-Internal-Secret", "wrong-secret"))
                .andExpect(status().isForbidden());

        // Admin unassigns courier
        AssignCourierRequest unassignReq = new AssignCourierRequest(null, null);
        mockMvc.perform(patch("/shipments/by-tracking/" + trackingNumber + "/assign")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(unassignReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedCourierId").isEmpty());
    }

    @Test
    @DisplayName("Phase 6B REST: Customer and courier cannot assign shipments")
    void shouldRejectNonAdminAssignmentViaRest() throws Exception {
        CreateShipmentRequest reqA = new CreateShipmentRequest(
                "Customer A", "Origin A", "Receiver A", "Dest A", 1.0);
        String resA = mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long shipmentId = objectMapper.readTree(resA).get("id").asLong();

        AssignCourierRequest assignReq = new AssignCourierRequest(303L, "Courier 303");

        // Customer attempt -> 403
        mockMvc.perform(patch("/shipments/" + shipmentId + "/assign")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(assignReq)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Courier attempt -> 403
        mockMvc.perform(patch("/shipments/" + shipmentId + "/assign")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(assignReq)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @DisplayName("Should return accurate dynamic route-based price quote via POST /shipments/quote")
    void shouldCalculatePricingQuoteSuccessfully() throws Exception {
        PricingQuoteRequest quoteRequest = new PricingQuoteRequest(
                "Mumbai Central",
                "Hyderabad Logistics Park",
                3.0,
                "express"
        );

        mockMvc.perform(post("/shipments/quote")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(quoteRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.routeDistanceKm").value(702.41))
                .andExpect(jsonPath("$.finalPrice").isNumber())
                .andExpect(jsonPath("$.pricingVersion").value("v1.0"))
                .andExpect(jsonPath("$.fareBreakdown.baseFare").value(50.0))
                .andExpect(jsonPath("$.fareBreakdown.distanceKm").value(702.41))
                .andExpect(jsonPath("$.fareBreakdown.speed").value("express"))
                .andExpect(jsonPath("$.fareBreakdown.speedMultiplier").value(1.5))
                .andExpect(jsonPath("$.fareBreakdown.weightTier1Kg").value(3.0))
                .andExpect(jsonPath("$.fareBreakdown.weightTier1Charge").value(15.0))
                .andExpect(jsonPath("$.fareBreakdown.weightSurcharge").value(15.0))
                .andExpect(jsonPath("$.fareBreakdown.formula").isString())
                .andExpect(jsonPath("$.currency").value("INR"));
    }

    @Test
    @DisplayName("Should reject past pickup date with 400 Bad Request")
    void shouldRejectPastPickupDateWithBadRequest() throws Exception {
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender Name", "Mumbai", "Receiver Name", "Hyderabad", 2.0);
        req.setPickupDate("2020-01-01"); // Clearly in the past

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message", containsString("past")));
    }

    @Test
    @DisplayName("Should reject pickup date beyond 1 year (far-future) with 400 Bad Request")
    void shouldRejectFarFuturePickupDateWithBadRequest() throws Exception {
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender Name", "Mumbai", "Receiver Name", "Hyderabad", 2.0);
        req.setPickupDate("3096-10-22"); // Far future year

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message", containsString("year(s) in advance")));
    }

    @Test
    @DisplayName("Should reject pickup date one day beyond maximum permitted with 400 Bad Request")
    void shouldRejectDateOneDayBeyondMaxWithBadRequest() throws Exception {
        LocalDate beyondMax = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusYears(1).plusDays(1);
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender Name", "Mumbai", "Receiver Name", "Hyderabad", 2.0);
        req.setPickupDate(beyondMax.toString());

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message", containsString("year(s) in advance")));
    }

    @Test
    @DisplayName("Should reject malformed pickup date with 400 Bad Request")
    void shouldRejectMalformedPickupDateWithBadRequest() throws Exception {
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender Name", "Mumbai", "Receiver Name", "Hyderabad", 2.0);
        req.setPickupDate("15-10-2026"); // Not YYYY-MM-DD

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message", containsString("YYYY-MM-DD")));
    }

    @Test
    @DisplayName("Should accept valid current or future pickup date and persist route distance and price")
    void shouldAcceptValidFutureDateAndPersistPricing() throws Exception {
        LocalDate tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1);
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender Name", "Mumbai", "Receiver Name", "Hyderabad", 2.0);
        req.setPickupDate(tomorrow.toString());
        req.setSpeed("standard");

        mockMvc.perform(post("/shipments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pickupDate").value(tomorrow.toString()))
                .andExpect(jsonPath("$.routeDistanceKm").value(702.41))
                .andExpect(jsonPath("$.finalPrice").isNumber())
                .andExpect(jsonPath("$.pricingVersion").value("v1.0"))
                .andExpect(jsonPath("$.fareBreakdown").isString());
    }
}

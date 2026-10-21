package com.swiftdispatch.tracking.service;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.controller.TrackingWebSocketController;
import com.swiftdispatch.tracking.dto.PublicTrackingEventMessage;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.exception.AccessDeniedException;
import com.swiftdispatch.tracking.exception.InvalidStatusTransitionException;
import com.swiftdispatch.tracking.exception.ShipmentNotFoundException;
import com.swiftdispatch.tracking.repository.TrackingRepository;
import com.swiftdispatch.tracking.security.StompPrincipal;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class ShipmentTrackingAuthorizationIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private TrackingRepository trackingRepository;

    @Autowired
    private TrackingService trackingService;

    @MockitoBean
    private SimpMessagingTemplate messagingTemplate;

    @MockitoBean
    private ShipmentAssignmentValidator assignmentValidator;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private TrackingWebSocketController webSocketController;

    private String courierAToken;
    private String courierBToken;
    private String adminToken;
    private String customerToken;

    private static final String TRACKING_ASSIGNED_A = "SD-ASSIGNED-A";
    private static final String TRACKING_UNASSIGNED = "SD-UNASSIGNED";
    private static final String TRACKING_DELIVERED = "SD-DELIVERED";
    private static final String TRACKING_CANCELLED = "SD-CANCELLED";
    private static final String TRACKING_NONEXISTENT = "SD-NONEXISTENT";

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        trackingRepository.deleteAll();
        Mockito.reset(messagingTemplate, assignmentValidator);

        webSocketController = new TrackingWebSocketController(trackingService, messagingTemplate);

        courierAToken = generateToken(501L, "courierA@swiftdispatch.com", "COURIER");
        courierBToken = generateToken(502L, "courierB@swiftdispatch.com", "COURIER");
        adminToken = generateToken(901L, "dispatcher@swiftdispatch.com", "ADMIN");
        customerToken = generateToken(101L, "customer@example.com", "CUSTOMER");

        // Mock assignment states
        Mockito.when(assignmentValidator.getAssignment(TRACKING_ASSIGNED_A))
                .thenReturn(new ShipmentAssignment(TRACKING_ASSIGNED_A, 101L, 501L, "Courier Alpha", "In Transit", true, true));

        Mockito.when(assignmentValidator.getAssignment(TRACKING_UNASSIGNED))
                .thenReturn(new ShipmentAssignment(TRACKING_UNASSIGNED, 101L, null, null, "Processing", true, true));

        Mockito.when(assignmentValidator.getAssignment(TRACKING_DELIVERED))
                .thenReturn(new ShipmentAssignment(TRACKING_DELIVERED, 101L, 501L, "Courier Alpha", "Delivered", true, false));

        Mockito.when(assignmentValidator.getAssignment(TRACKING_CANCELLED))
                .thenReturn(new ShipmentAssignment(TRACKING_CANCELLED, 101L, 501L, "Courier Alpha", "Cancelled", true, false));

        Mockito.when(assignmentValidator.getAssignment(TRACKING_NONEXISTENT))
                .thenReturn(ShipmentAssignment.missing(TRACKING_NONEXISTENT));
    }

    private String generateToken(Long userId, String email, String role) {
        SecretKey key = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
        return Jwts.builder()
                .subject(email)
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000))
                .signWith(key)
                .compact();
    }

    @Test
    @DisplayName("Scenario 1: Authorized assigned courier submits tracking update via REST -> 201 Created, DB saved, broadcasted")
    void testAssignedCourierRestUpdateSuccess() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Mumbai Gateway", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trackingNumber").value(TRACKING_ASSIGNED_A))
                .andExpect(jsonPath("$.location").value("Mumbai Gateway"))
                .andExpect(jsonPath("$.status").value("In Transit"));

        // Verify DB write
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A);
        assertThat(events).hasSize(1);
        assertThat(events.get(0).getLocation()).isEqualTo("Mumbai Gateway");

        // Verify WebSocket broadcast
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/" + TRACKING_ASSIGNED_A), any(PublicTrackingEventMessage.class));
    }

    @Test
    @DisplayName("Scenario 2: Authorized courier submits tracking update via STOMP -> DB saved, broadcasted")
    void testAssignedCourierStompUpdateSuccess() {
        StompPrincipal principalA = new StompPrincipal("courierA@swiftdispatch.com", 501L, "COURIER");
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 18.5204, 73.8567, "Pune Junction", "In Transit");

        webSocketController.handleCourierUpdate(request, principalA);

        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A);
        assertThat(events).hasSize(1);
        assertThat(events.get(0).getLocation()).isEqualTo("Pune Junction");

        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/" + TRACKING_ASSIGNED_A), any(PublicTrackingEventMessage.class));
    }

    @Test
    @DisplayName("Scenario 3: Courier B attempts to update shipment assigned to Courier A -> 403 Forbidden, 0 DB rows, 0 broadcasts")
    void testMismatchedCourierRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Unauthorized Checkpoint", "In Transit");

        // REST attempt
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Courier is not authorized to submit updates for this shipment"));

        // STOMP attempt
        StompPrincipal principalB = new StompPrincipal("courierB@swiftdispatch.com", 502L, "COURIER");
        assertThatThrownBy(() -> webSocketController.handleCourierUpdate(request, principalB))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Courier is not authorized to submit updates for this shipment");

        // Guarantee 0 DB writes and 0 WebSocket broadcasts
        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 4: Courier attempts to update unassigned shipment -> 403 Forbidden, 0 DB rows, 0 broadcasts")
    void testCourierUpdateUnassignedShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_UNASSIGNED, 19.0760, 72.8777, "Unassigned Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Shipment is not assigned to any courier"));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_UNASSIGNED)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 5: Courier attempts update on Delivered terminal shipment -> 400 Bad Request, 0 DB rows, 0 broadcasts")
    void testCourierUpdateDeliveredShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_DELIVERED, 19.0760, 72.8777, "Post-delivery Checkpoint", "Delivered");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cannot submit tracking updates for delivered or cancelled shipment: " + TRACKING_DELIVERED));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_DELIVERED)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 6: Courier attempts update on Cancelled terminal shipment -> 400 Bad Request, 0 DB rows, 0 broadcasts")
    void testCourierUpdateCancelledShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_CANCELLED, 19.0760, 72.8777, "Post-cancel Checkpoint", "Cancelled");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cannot submit tracking updates for delivered or cancelled shipment: " + TRACKING_CANCELLED));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_CANCELLED)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 7: Courier attempts update on Non-Existent shipment -> 404 Not Found, 0 DB rows, 0 broadcasts")
    void testCourierUpdateNonExistentShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_NONEXISTENT, 19.0760, 72.8777, "Phantom Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Shipment not found with tracking number: " + TRACKING_NONEXISTENT));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_NONEXISTENT)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 8: Admin submits update for assigned shipment (dispatcher override) -> 201 Created")
    void testAdminOverrideOnAssignedShipment() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Dispatcher Override Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trackingNumber").value(TRACKING_ASSIGNED_A));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A)).hasSize(1);
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/" + TRACKING_ASSIGNED_A), any(PublicTrackingEventMessage.class));
    }

    @Test
    @DisplayName("Scenario 9: Admin submits update for unassigned active shipment (hub intake) -> 201 Created")
    void testAdminUpdateOnUnassignedActiveShipment() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_UNASSIGNED, 19.0760, 72.8777, "Central Sorting Intake", "Processing");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trackingNumber").value(TRACKING_UNASSIGNED));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_UNASSIGNED)).hasSize(1);
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/" + TRACKING_UNASSIGNED), any(PublicTrackingEventMessage.class));
    }

    @Test
    @DisplayName("Scenario 10: Admin attempts update on terminal Delivered shipment -> 400 Bad Request")
    void testAdminUpdateOnTerminalShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_DELIVERED, 19.0760, 72.8777, "Terminal Checkpoint", "Delivered");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cannot submit tracking updates for delivered or cancelled shipment: " + TRACKING_DELIVERED));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_DELIVERED)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 11: Admin attempts update on Non-Existent shipment -> 404 Not Found")
    void testAdminUpdateOnNonExistentShipmentRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_NONEXISTENT, 19.0760, 72.8777, "Phantom Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Shipment not found with tracking number: " + TRACKING_NONEXISTENT));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_NONEXISTENT)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 12: Customer attempts tracking update -> 403 Forbidden")
    void testCustomerAttemptingTrackingUpdateRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Customer Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 13: Unauthenticated caller attempts tracking update -> 401 Unauthorized")
    void testUnauthenticatedTrackingUpdateRejected() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Anonymous Checkpoint", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(TRACKING_ASSIGNED_A)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(any(String.class), any(Object.class));
    }

    @Test
    @DisplayName("Scenario 14: Privacy check — Telemetry broadcasts contain strictly public fields and zero customer PII")
    void testBroadcastPrivacyGuarantees() throws Exception {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                TRACKING_ASSIGNED_A, 19.0760, 72.8777, "Mumbai Hub", "In Transit");

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        ArgumentCaptor<PublicTrackingEventMessage> captor = ArgumentCaptor.forClass(PublicTrackingEventMessage.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/" + TRACKING_ASSIGNED_A), captor.capture());

        PublicTrackingEventMessage msg = captor.getValue();
        assertThat(msg.getTrackingNumber()).isEqualTo(TRACKING_ASSIGNED_A);
        assertThat(msg.getLatitude()).isEqualTo(19.0760);
        assertThat(msg.getLongitude()).isEqualTo(72.8777);
        assertThat(msg.getLocation()).isEqualTo("Mumbai Hub");
        assertThat(msg.getStatus()).isEqualTo("In Transit");
        assertThat(msg.getTimestamp()).isNotNull();

        // Strict verification: No customer names, phone numbers, or private delivery addresses
        assertThat(msg.getClass().getDeclaredFields())
                .noneMatch(f -> f.getName().toLowerCase().contains("customer") ||
                                f.getName().toLowerCase().contains("phone") ||
                                f.getName().toLowerCase().contains("email") ||
                                (f.getName().toLowerCase().contains("address") && !f.getName().contains("Location")));
    }

    @Test
    @DisplayName("Phase 6C Security: Assignment authorization is rechecked dynamically when assignments change")
    void testDynamicAssignmentRecheckWhenAssignmentChanges() throws Exception {
        String dynamicTracking = "SD-DYNAMIC-RECHECK";
        UpdateTrackingRequest req = new UpdateTrackingRequest(
                dynamicTracking, 19.0760, 72.8777, "Waypoint 1", "In Transit");

        // 1. Initial State: Assigned to Courier A (501L)
        Mockito.when(assignmentValidator.getAssignment(dynamicTracking))
                .thenReturn(new ShipmentAssignment(dynamicTracking, 101L, 501L, "Courier Alpha", "In Transit", true, true));

        // Courier A updates successfully
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());

        // Courier B is rejected (403)
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        // 2. Admin reassigns shipment to Courier B (502L)
        Mockito.when(assignmentValidator.getAssignment(dynamicTracking))
                .thenReturn(new ShipmentAssignment(dynamicTracking, 101L, 502L, "Courier Bravo", "In Transit", true, true));

        // Courier A is now immediately rejected (403)
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Courier is not authorized to submit updates for this shipment"));

        // Courier B now updates successfully (201)
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());

        // 3. Admin unassigns shipment
        Mockito.when(assignmentValidator.getAssignment(dynamicTracking))
                .thenReturn(new ShipmentAssignment(dynamicTracking, 101L, null, null, "Processing", true, true));

        // Both couriers are rejected (403)
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Phase 6C Security: Inter-service checks fail closed if shipment service is unavailable")
    void testFailsClosedWhenShipmentServiceIsUnavailable() throws Exception {
        String failedTracking = "SD-FAIL-CLOSED";
        UpdateTrackingRequest req = new UpdateTrackingRequest(
                failedTracking, 19.0760, 72.8777, "Offline Waypoint", "In Transit");

        // Shipment service returns missing (due to network timeout/outage)
        Mockito.when(assignmentValidator.getAssignment(failedTracking))
                .thenReturn(ShipmentAssignment.missing(failedTracking));

        // Attempt by courier must fail closed (404 / rejection, 0 DB writes, 0 WS broadcasts)
        mockMvc.perform(post("/tracking/update")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + courierAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Shipment not found with tracking number: " + failedTracking));

        assertThat(trackingRepository.findByTrackingNumberOrderByTimestampDesc(failedTracking)).isEmpty();
        verify(messagingTemplate, never()).convertAndSend(eq("/topic/tracking/" + failedTracking), any(Object.class));
    }
}

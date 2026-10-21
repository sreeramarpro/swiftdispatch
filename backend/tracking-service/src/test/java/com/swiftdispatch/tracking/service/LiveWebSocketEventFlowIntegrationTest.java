package com.swiftdispatch.tracking.service;

import java.lang.reflect.Type;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.mockito.Mockito;
import org.springframework.messaging.converter.CompositeMessageConverter;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.dto.PublicTrackingEventMessage;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.repository.TrackingRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
public class LiveWebSocketEventFlowIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private TrackingRepository trackingRepository;

    @MockitoBean
    private ShipmentAssignmentValidator assignmentValidator;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private WebSocketStompClient stompClient;
    private ObjectMapper objectMapper;
    private HttpClient httpClient;

    @BeforeEach
    void setUp() {
        trackingRepository.deleteAll();

        Mockito.when(assignmentValidator.getAssignment(Mockito.anyString())).thenAnswer(invocation -> {
            String tracking = invocation.getArgument(0);
            Long courierId = 501L;
            if (tracking != null && tracking.contains("002")) {
                courierId = 502L;
            } else if (tracking != null && tracking.contains("003")) {
                courierId = 503L;
            }
            return new ShipmentAssignment(tracking, 101L, courierId, "Live Courier", "In Transit", true, true);
        });

        objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());
        httpClient = HttpClient.newHttpClient();

        stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(converter);
    }

    private String generateJwt(Long userId, String email, String role) {
        return Jwts.builder()
                .subject(email)
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    private String getWsUrl() {
        return "ws://localhost:" + port + "/ws/tracking";
    }

    @Test
    @DisplayName("Live TCP WebSocket: REST update broadcasts to connected STOMP subscriber in real time")
    void testRestToWebSocketLiveEventFlow() throws Exception {
        String trackingNumber = "SWIFT-LIVE-001";
        CompletableFuture<PublicTrackingEventMessage> messageFuture = new CompletableFuture<>();

        // 1. Connect unauthenticated guest client over real TCP WebSocket
        StompHeaders connectHeaders = new StompHeaders();
        StompSession session = stompClient.connectAsync(getWsUrl(), (WebSocketHttpHeaders) null, connectHeaders, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        assertThat(session.isConnected()).isTrue();

        // 2. Subscribe to public shipment topic
        session.subscribe("/topic/tracking/" + trackingNumber, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return PublicTrackingEventMessage.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                if (payload instanceof PublicTrackingEventMessage eventMessage) {
                    messageFuture.complete(eventMessage);
                }
            }
        });

        // 3. Post tracking update via REST endpoint with courier JWT
        String courierToken = generateJwt(501L, "courier.live@swiftdispatch.com", "COURIER");
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                trackingNumber,
                12.9716,
                77.5946,
                "Bangalore Transit Hub",
                "In Transit"
        );
        String requestJson = objectMapper.writeValueAsString(request);

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/tracking/update"))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + courierToken)
                .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                .build();

        HttpResponse<String> httpResponse = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        assertThat(httpResponse.statusCode()).isEqualTo(201);

        // 4. Verify message arrived at the WebSocket subscriber over real TCP
        PublicTrackingEventMessage liveMsg = messageFuture.get(5, TimeUnit.SECONDS);
        assertThat(liveMsg).isNotNull();
        assertThat(liveMsg.getTrackingNumber()).isEqualTo(trackingNumber);
        assertThat(liveMsg.getLocation()).isEqualTo("Bangalore Transit Hub");
        assertThat(liveMsg.getStatus()).isEqualTo("In Transit");
        assertThat(liveMsg.getLatitude()).isEqualTo(12.9716);
        assertThat(liveMsg.getLongitude()).isEqualTo(77.5946);

        // 5. Verify database persistence
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDescIdDesc(trackingNumber);
        assertThat(events).hasSize(1);
        assertThat(events.get(0).getLocation()).isEqualTo("Bangalore Transit Hub");

        session.disconnect();
    }

    @Test
    @DisplayName("Live TCP WebSocket: Authenticated courier sends update via STOMP /app/tracking/update and broadcasts")
    void testWebSocketOriginatedUpdateFlow() throws Exception {
        String trackingNumber = "SWIFT-LIVE-002";
        CompletableFuture<PublicTrackingEventMessage> messageFuture = new CompletableFuture<>();

        // Connect authenticated courier client
        String courierToken = generateJwt(502L, "courier.stomp@swiftdispatch.com", "COURIER");
        StompHeaders connectHeaders = new StompHeaders();
        connectHeaders.add("Authorization", "Bearer " + courierToken);

        StompSession session = stompClient.connectAsync(getWsUrl(), (WebSocketHttpHeaders) null, connectHeaders, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        assertThat(session.isConnected()).isTrue();

        // Subscribe to public tracking topic
        session.subscribe("/topic/tracking/" + trackingNumber, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return PublicTrackingEventMessage.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                if (payload instanceof PublicTrackingEventMessage eventMessage) {
                    messageFuture.complete(eventMessage);
                }
            }
        });

        // Send update over WebSocket STOMP
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                trackingNumber,
                19.0760,
                72.8777,
                "Mumbai Central Depot",
                "Out for Delivery"
        );

        session.send("/app/tracking/update", request);

        // Verify broadcast arrived at subscriber
        PublicTrackingEventMessage liveMsg = messageFuture.get(5, TimeUnit.SECONDS);
        assertThat(liveMsg).isNotNull();
        assertThat(liveMsg.getTrackingNumber()).isEqualTo(trackingNumber);
        assertThat(liveMsg.getLocation()).isEqualTo("Mumbai Central Depot");
        assertThat(liveMsg.getStatus()).isEqualTo("Out for Delivery");
        assertThat(liveMsg.getLatitude()).isEqualTo(19.0760);
        assertThat(liveMsg.getLongitude()).isEqualTo(72.8777);

        // Verify database persistence
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDescIdDesc(trackingNumber);
        assertThat(events).hasSize(1);
        assertThat(events.get(0).getStatus()).isEqualTo("Out for Delivery");

        session.disconnect();
    }

    @Test
    @DisplayName("Live TCP WebSocket: Rejects invalid coordinates over STOMP and does not broadcast")
    void testInvalidCoordinatesRejection() throws Exception {
        String trackingNumber = "SWIFT-LIVE-003";
        CompletableFuture<PublicTrackingEventMessage> messageFuture = new CompletableFuture<>();

        String courierToken = generateJwt(503L, "courier3@swiftdispatch.com", "COURIER");
        StompHeaders connectHeaders = new StompHeaders();
        connectHeaders.add("Authorization", "Bearer " + courierToken);

        StompSession session = stompClient.connectAsync(getWsUrl(), (WebSocketHttpHeaders) null, connectHeaders, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        session.subscribe("/topic/tracking/" + trackingNumber, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return PublicTrackingEventMessage.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                if (payload instanceof PublicTrackingEventMessage eventMessage) {
                    messageFuture.complete(eventMessage);
                }
            }
        });

        // Send invalid latitude 150.0 (valid is -90 to +90)
        UpdateTrackingRequest invalidRequest = new UpdateTrackingRequest(
                trackingNumber,
                150.0,
                72.8777,
                "Invalid Latitude Hub",
                "In Transit"
        );

        session.send("/app/tracking/update", invalidRequest);

        // Verify that subscriber does NOT receive any message within 2 seconds
        assertThatThrownBy(() -> messageFuture.get(2, TimeUnit.SECONDS))
                .isInstanceOf(TimeoutException.class);

        // Verify database was NOT updated
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDescIdDesc(trackingNumber);
        assertThat(events).isEmpty();

        session.disconnect();
    }

    @Test
    @DisplayName("Live TCP WebSocket: Unauthorized customer cannot submit updates via STOMP /app/tracking/update")
    void testUnauthorizedCustomerCannotSubmitUpdate() throws Exception {
        String trackingNumber = "SWIFT-LIVE-004";
        CompletableFuture<PublicTrackingEventMessage> messageFuture = new CompletableFuture<>();

        // Connect as CUSTOMER (not COURIER or ADMIN)
        String customerToken = generateJwt(504L, "customer@example.com", "CUSTOMER");
        StompHeaders connectHeaders = new StompHeaders();
        connectHeaders.add("Authorization", "Bearer " + customerToken);

        StompSession session = stompClient.connectAsync(getWsUrl(), (WebSocketHttpHeaders) null, connectHeaders, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);

        session.subscribe("/topic/tracking/" + trackingNumber, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return PublicTrackingEventMessage.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                if (payload instanceof PublicTrackingEventMessage eventMessage) {
                    messageFuture.complete(eventMessage);
                }
            }
        });

        UpdateTrackingRequest request = new UpdateTrackingRequest(
                trackingNumber,
                13.0827,
                80.2707,
                "Chennai Sort Facility",
                "In Transit"
        );

        session.send("/app/tracking/update", request);

        // Verify message was blocked and not broadcast
        assertThatThrownBy(() -> messageFuture.get(2, TimeUnit.SECONDS))
                .isInstanceOf(TimeoutException.class);

        // Verify database was NOT updated
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDescIdDesc(trackingNumber);
        assertThat(events).isEmpty();

        if (session.isConnected()) {
            try {
                session.disconnect();
            } catch (Exception ignored) {
            }
        }
    }
}

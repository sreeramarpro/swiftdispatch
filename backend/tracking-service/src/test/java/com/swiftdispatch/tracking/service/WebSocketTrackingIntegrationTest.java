package com.swiftdispatch.tracking.service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.controller.TrackingWebSocketController;
import com.swiftdispatch.tracking.dto.PublicTrackingEventMessage;
import com.swiftdispatch.tracking.dto.TrackingEventResponse;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.exception.AccessDeniedException;
import com.swiftdispatch.tracking.repository.TrackingRepository;
import com.swiftdispatch.tracking.security.AuthenticatedUser;
import com.swiftdispatch.tracking.security.StompPrincipal;
import com.swiftdispatch.tracking.security.WebSocketAuthChannelInterceptor;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@SpringBootTest
@ActiveProfiles("test")
class WebSocketTrackingIntegrationTest {

    @Autowired
    private TrackingRepository trackingRepository;

    @Autowired
    private TrackingService trackingService;

    @Autowired
    private WebSocketAuthChannelInterceptor channelInterceptor;

    @MockitoBean
    private SimpMessagingTemplate messagingTemplate;

    @MockitoBean
    private ShipmentAssignmentValidator assignmentValidator;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private TrackingWebSocketController webSocketController;

    @BeforeEach
    void setUp() {
        trackingRepository.deleteAll();
        Mockito.when(assignmentValidator.getAssignment(Mockito.anyString())).thenAnswer(invocation -> {
            String tracking = invocation.getArgument(0);
            return new ShipmentAssignment(tracking, 101L, 301L, "Courier 301", "In Transit", true, true);
        });
        webSocketController = new TrackingWebSocketController(trackingService, messagingTemplate);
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

    @Test
    @DisplayName("STOMP Interceptor: Authenticates courier via JWT in native Authorization header")
    void shouldAuthenticateCourierFromStompNativeHeader() {
        String token = generateJwt(301L, "courier@swiftdispatch.com", "COURIER");

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.addNativeHeader("Authorization", "Bearer " + token);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        MessageChannel mockChannel = Mockito.mock(MessageChannel.class);
        Message<?> result = channelInterceptor.preSend(message, mockChannel);

        assertThat(result).isNotNull();
        StompHeaderAccessor resultAccessor = StompHeaderAccessor.wrap(result);
        assertThat(resultAccessor.getUser()).isInstanceOf(StompPrincipal.class);

        StompPrincipal principal = (StompPrincipal) resultAccessor.getUser();
        assertThat(principal.getName()).isEqualTo("courier@swiftdispatch.com");
        assertThat(principal.getUserId()).isEqualTo(301L);
        assertThat(principal.isCourier()).isTrue();
    }

    @Test
    @DisplayName("STOMP Interceptor: Allows unauthenticated connection as guest for public tracking")
    void shouldAllowUnauthenticatedStompConnectionForPublicTracking() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        MessageChannel mockChannel = Mockito.mock(MessageChannel.class);
        Message<?> result = channelInterceptor.preSend(message, mockChannel);

        assertThat(result).isNotNull();
        StompHeaderAccessor resultAccessor = StompHeaderAccessor.wrap(result);
        assertThat(resultAccessor.getUser()).isNull();
    }

    @Test
    @DisplayName("STOMP Interceptor: Allows public subscription to /topic/tracking/{trackingNumber}")
    void shouldAllowPublicSubscriptionToTrackingTopic() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/tracking/SD-99887");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        MessageChannel mockChannel = Mockito.mock(MessageChannel.class);
        Message<?> result = channelInterceptor.preSend(message, mockChannel);

        assertThat(result).isNotNull();
    }

    @Test
    @DisplayName("STOMP Interceptor: Rejects unauthenticated subscription to private /user/queue/tracking")
    void shouldRejectUnauthenticatedSubscriptionToPrivateQueue() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/user/queue/tracking");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        MessageChannel mockChannel = Mockito.mock(MessageChannel.class);

        assertThatThrownBy(() -> channelInterceptor.preSend(message, mockChannel))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Authentication required");
    }

    @Test
    @DisplayName("STOMP Interceptor: Rejects non-courier user sending to /app/tracking/update")
    void shouldRejectCustomerSendingCourierUpdateOverWebSocket() {
        StompPrincipal customer = new StompPrincipal("customer@example.com", 101L, "CUSTOMER");

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination("/app/tracking/update");
        accessor.setUser(customer);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        MessageChannel mockChannel = Mockito.mock(MessageChannel.class);

        assertThatThrownBy(() -> channelInterceptor.preSend(message, mockChannel))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only couriers or dispatchers");
    }

    @Test
    @DisplayName("WebSocket Controller: Authorized courier updates coordinates, persists in DB and broadcasts STOMP event")
    void shouldHandleCourierUpdateAndBroadcastStompEvent() {
        StompPrincipal courierPrincipal = new StompPrincipal("courier@swiftdispatch.com", 301L, "COURIER");

        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-WS-12345",
                12.9716,
                77.5946,
                "Bangalore Transit Hub",
                "In Transit"
        );

        webSocketController.handleCourierUpdate(request, courierPrincipal);

        // Verify database persistence
        List<TrackingEvent> events = trackingRepository.findByTrackingNumberOrderByTimestampDesc("SD-WS-12345");
        assertThat(events).hasSize(1);
        TrackingEvent saved = events.get(0);
        assertThat(saved.getTrackingNumber()).isEqualTo("SD-WS-12345");
        assertThat(saved.getLatitude()).isEqualTo(12.9716);
        assertThat(saved.getLongitude()).isEqualTo(77.5946);
        assertThat(saved.getLocation()).isEqualTo("Bangalore Transit Hub");

        // Verify broadcast over STOMP template
        ArgumentCaptor<PublicTrackingEventMessage> messageCaptor = ArgumentCaptor.forClass(PublicTrackingEventMessage.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/SD-WS-12345"), messageCaptor.capture());

        PublicTrackingEventMessage broadcast = messageCaptor.getValue();
        assertThat(broadcast.getTrackingNumber()).isEqualTo("SD-WS-12345");
        assertThat(broadcast.getStatus()).isEqualTo("In Transit");
        assertThat(broadcast.getLatitude()).isEqualTo(12.9716);
        assertThat(broadcast.getLongitude()).isEqualTo(77.5946);
        assertThat(broadcast.getLocation()).isEqualTo("Bangalore Transit Hub");
        assertThat(broadcast.getTimestamp()).isNotNull();

        // Security check: Verify no customer PII exists on broadcast
        assertThat(broadcast.getClass().getDeclaredFields())
                .noneMatch(f -> f.getName().toLowerCase().contains("customer") ||
                                f.getName().toLowerCase().contains("phone") ||
                                f.getName().toLowerCase().contains("email") ||
                                f.getName().toLowerCase().contains("address") && !f.getName().contains("Location"));
    }

    @Test
    @DisplayName("WebSocket Controller: Rejects invalid coordinates (out of range latitude/longitude)")
    void shouldRejectInvalidCoordinates() {
        StompPrincipal courierPrincipal = new StompPrincipal("courier@swiftdispatch.com", 301L, "COURIER");

        UpdateTrackingRequest invalidLat = new UpdateTrackingRequest("SD-WS-12345", 195.0, 77.0, "Hub", "In Transit");
        assertThatThrownBy(() -> webSocketController.handleCourierUpdate(invalidLat, courierPrincipal))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Latitude must be between -90.0 and 90.0");

        UpdateTrackingRequest invalidLng = new UpdateTrackingRequest("SD-WS-12345", 12.0, 205.0, "Hub", "In Transit");
        assertThatThrownBy(() -> webSocketController.handleCourierUpdate(invalidLng, courierPrincipal))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Longitude must be between -180.0 and 180.0");
    }

    @Test
    @DisplayName("REST to WebSocket: REST update via TrackingService automatically triggers real-time STOMP broadcast")
    void shouldBroadcastStompEventOnRestUpdate() {
        AuthenticatedUser courierUser = new AuthenticatedUser(301L, "courier@swiftdispatch.com", "COURIER");
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-REST-WS",
                18.5204,
                73.8567,
                "Pune Gateway",
                "Out for Delivery"
        );

        TrackingEventResponse response = trackingService.updateLocation(request, courierUser);
        assertThat(response.getTrackingNumber()).isEqualTo("SD-REST-WS");

        ArgumentCaptor<PublicTrackingEventMessage> messageCaptor = ArgumentCaptor.forClass(PublicTrackingEventMessage.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/tracking/SD-REST-WS"), messageCaptor.capture());

        PublicTrackingEventMessage broadcast = messageCaptor.getValue();
        assertThat(broadcast.getTrackingNumber()).isEqualTo("SD-REST-WS");
        assertThat(broadcast.getStatus()).isEqualTo("Out for Delivery");
        assertThat(broadcast.getLocation()).isEqualTo("Pune Gateway");
    }
}

package com.swiftdispatch.tracking.security;

import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import com.swiftdispatch.tracking.exception.AccessDeniedException;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Component
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {

    @Value("${jwt.secret}")
    private String secret;

    public WebSocketAuthChannelInterceptor() {
    }

    public WebSocketAuthChannelInterceptor(String secret) {
        this.secret = secret;
    }

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            accessor = StompHeaderAccessor.wrap(message);
        }

        StompCommand command = accessor.getCommand();
        if (command == null) {
            return message;
        }

        switch (command) {
            case CONNECT -> {
                return handleConnect(message, accessor);
            }
            case SUBSCRIBE -> handleSubscribe(accessor);
            case SEND -> handleSend(accessor);
            default -> {
            }
        }

        return message;
    }

    private Message<?> handleConnect(Message<?> message, StompHeaderAccessor accessor) {
        List<String> authHeaders = accessor.getNativeHeader("Authorization");
        String authHeader = (authHeaders != null && !authHeaders.isEmpty()) ? authHeaders.get(0) : null;

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            Claims claims;
            try {
                claims = Jwts.parser()
                        .verifyWith(getSigningKey())
                        .build()
                        .parseSignedClaims(token)
                        .getPayload();
            } catch (JwtException e) {
                throw new IllegalArgumentException("Invalid or expired JWT token in WebSocket connection", e);
            }

            String email = claims.getSubject();
            Long userId = null;
            Object userIdClaim = claims.get("userId");
            if (userIdClaim instanceof Number number) {
                userId = number.longValue();
            } else if (userIdClaim != null) {
                try {
                    userId = Long.parseLong(userIdClaim.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }

            String role = "CUSTOMER";
            Object roleClaim = claims.get("role");
            if (roleClaim != null) {
                role = roleClaim.toString().trim();
            }

            StompPrincipal principal = new StompPrincipal(email, userId, role);
            if (accessor.isMutable()) {
                accessor.setUser(principal);
                return message;
            } else {
                StompHeaderAccessor mutableAccessor = StompHeaderAccessor.wrap(message);
                mutableAccessor.setUser(principal);
                return org.springframework.messaging.support.MessageBuilder.createMessage(
                        message.getPayload(),
                        mutableAccessor.getMessageHeaders()
                );
            }
        }
        return message;
        // If no token, client is treated as anonymous guest for public tracking
    }

    private void handleSubscribe(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }

        // Public tracking topic: /topic/tracking/{trackingNumber} allows all clients
        if (destination.startsWith("/topic/tracking/")) {
            return;
        }

        // Private user queues require authenticated session
        if (destination.startsWith("/user/") || destination.startsWith("/queue/")) {
            if (!(accessor.getUser() instanceof StompPrincipal)) {
                throw new AccessDeniedException("Authentication required to subscribe to private tracking queues");
            }
        }
    }

    private void handleSend(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }

        // Publishing courier updates requires COURIER or ADMIN role
        if (destination.startsWith("/app/tracking/update") || destination.startsWith("/app/update")) {
            if (!(accessor.getUser() instanceof StompPrincipal principal)) {
                throw new AccessDeniedException("Authentication required to submit courier tracking updates");
            }

            if (!principal.isCourier() && !principal.isAdmin()) {
                throw new AccessDeniedException("Only couriers or dispatchers can submit live tracking updates");
            }
        }
    }
}

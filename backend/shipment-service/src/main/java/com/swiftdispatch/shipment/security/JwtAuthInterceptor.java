package com.swiftdispatch.shipment.security;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.swiftdispatch.shipment.dto.ErrorResponse;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthInterceptor implements HandlerInterceptor {

    @Value("${jwt.secret}")
    private String secret;

    private final ObjectMapper objectMapper;

    @Autowired
    public JwtAuthInterceptor(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public JwtAuthInterceptor(String secret, ObjectMapper objectMapper) {
        this.secret = secret;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper().registerModule(new JavaTimeModule());
    }

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            sendUnauthorizedResponse(response, request.getRequestURI(), "Missing or invalid Authorization header");
            return false;
        }

        String token = authHeader.substring(7).trim();

        try {
            Claims claims = Jwts.parser()
                    .verifyWith(getSigningKey())
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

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

            boolean emailVerified = true;
            Object verifiedClaim = claims.get("emailVerified");
            if (verifiedClaim instanceof Boolean b) {
                emailVerified = b;
            } else if (verifiedClaim != null) {
                emailVerified = Boolean.parseBoolean(verifiedClaim.toString().trim());
            }

            AuthenticatedUser user = new AuthenticatedUser(userId, email, role, emailVerified);
            UserContext.setCurrentUser(user);
            request.setAttribute("AUTHENTICATED_USER", user);
            return true;

        } catch (Exception e) {
            sendUnauthorizedResponse(response, request.getRequestURI(), "Invalid or expired JWT token");
            return false;
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        UserContext.clear();
    }

    private void sendUnauthorizedResponse(HttpServletResponse response, String path, String message) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ErrorResponse error = new ErrorResponse(
                HttpStatus.UNAUTHORIZED.value(),
                HttpStatus.UNAUTHORIZED.getReasonPhrase(),
                message,
                path
        );
        response.getWriter().write(objectMapper.writeValueAsString(error));
    }
}

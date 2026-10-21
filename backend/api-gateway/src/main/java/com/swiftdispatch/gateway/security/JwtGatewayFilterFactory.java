package com.swiftdispatch.gateway.security;

import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Component
public class JwtGatewayFilterFactory
        extends AbstractGatewayFilterFactory<Object> {

    @Value("${jwt.secret}")
    private String secret;

    public JwtGatewayFilterFactory() {
        super(Object.class);
    }

    public JwtGatewayFilterFactory(String secret) {
        super(Object.class);
        this.secret = secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public GatewayFilter apply(Object config) {
        return (exchange, chain) -> {
            String path = exchange.getRequest().getPath().value();

            // Security Guard: Prevent public exposure of internal inter-service endpoints via API Gateway
            if (path.contains("/internal/") || path.endsWith("/internal")) {
                exchange.getResponse().setStatusCode(HttpStatus.NOT_FOUND);
                return exchange.getResponse().setComplete();
            }

            String authHeader = exchange.getRequest()
                    .getHeaders()
                    .getFirst(HttpHeaders.AUTHORIZATION);

            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                // Allow public unauthenticated access for public tracking lookups (matching both raw and stripped paths)
                if (org.springframework.http.HttpMethod.GET.equals(exchange.getRequest().getMethod())
                        && (path.startsWith("/api/tracking/") || path.equals("/api/tracking")
                        || path.startsWith("/tracking/") || path.equals("/tracking"))) {
                    ServerHttpRequest.Builder publicRequestBuilder = exchange.getRequest().mutate();
                    publicRequestBuilder.headers(httpHeaders -> {
                        httpHeaders.remove("X-User-Email");
                        httpHeaders.remove("X-User-Id");
                        httpHeaders.remove("X-User-Role");
                        httpHeaders.remove("X-User-Roles");
                        httpHeaders.remove("X-Internal-Secret");
                    });
                    return chain.filter(exchange.mutate().request(publicRequestBuilder.build()).build());
                }

                exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                return exchange.getResponse().setComplete();
            }

            String token = authHeader.substring(7).trim();

            try {
                Claims claims = Jwts.parser()
                        .verifyWith(getSigningKey())
                        .build()
                        .parseSignedClaims(token)
                        .getPayload();

                ServerHttpRequest.Builder requestBuilder = exchange.getRequest().mutate();

                // Strip any client-supplied identity and internal security headers
                requestBuilder.headers(httpHeaders -> {
                    httpHeaders.remove("X-User-Email");
                    httpHeaders.remove("X-User-Id");
                    httpHeaders.remove("X-User-Role");
                    httpHeaders.remove("X-User-Roles");
                    httpHeaders.remove("X-Internal-Secret");
                });

                // Propagate verified identity claims from validated JWT payload
                String subject = claims.getSubject();
                if (subject != null && !subject.trim().isEmpty()) {
                    requestBuilder.header("X-User-Email", subject.trim());
                }

                // Propagate user ID only if present in claims; never invent or fabricate an ID
                Object userIdClaim = claims.get("userId");
                if (userIdClaim == null) {
                    userIdClaim = claims.get("id");
                }
                if (userIdClaim != null) {
                    String userIdStr = String.valueOf(userIdClaim).trim();
                    if (!userIdStr.isEmpty()) {
                        requestBuilder.header("X-User-Id", userIdStr);
                    }
                }

                // Propagate role only if present in claims
                Object roleClaim = claims.get("role");
                if (roleClaim == null) {
                    roleClaim = claims.get("roles");
                }
                if (roleClaim != null) {
                    String roleStr = String.valueOf(roleClaim).trim();
                    if (!roleStr.isEmpty()) {
                        requestBuilder.header("X-User-Role", roleStr);
                    }
                }

                ServerWebExchange mutatedExchange = exchange.mutate()
                        .request(requestBuilder.build())
                        .build();

                return chain.filter(mutatedExchange);

            } catch (Exception e) {
                exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                return exchange.getResponse().setComplete();
            }
        };
    }
}

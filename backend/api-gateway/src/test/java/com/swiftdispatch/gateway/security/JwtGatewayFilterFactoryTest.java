package com.swiftdispatch.gateway.security;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;
import reactor.test.StepVerifier;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.assertj.core.api.Assertions.assertThat;

class JwtGatewayFilterFactoryTest {

    private static final String TEST_SECRET = "TestSecretKeyForJwtAuthenticationMustBeAtLeast256BitsLong1234567890";
    private JwtGatewayFilterFactory filterFactory;
    private GatewayFilter filter;

    @BeforeEach
    void setUp() {
        filterFactory = new JwtGatewayFilterFactory(TEST_SECRET);
        filter = filterFactory.apply(new Object());
    }

    private String createToken(String subject, long expiryDeltaMs) {
        SecretKey key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        Date now = new Date();
        return Jwts.builder()
                .subject(subject)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expiryDeltaMs))
                .signWith(key)
                .compact();
    }

    @Test
    @DisplayName("Should reject request with 401 UNAUTHORIZED when Authorization header is missing")
    void shouldReturnUnauthorizedWhenAuthorizationHeaderMissing() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments").build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        GatewayFilterChain chain = ex -> Mono.empty();

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("Should reject request with 401 UNAUTHORIZED when Authorization header lacks Bearer prefix")
    void shouldReturnUnauthorizedWhenAuthorizationHeaderDoesNotStartWithBearer() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Basic dXNlcjpwYXNz")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        GatewayFilterChain chain = ex -> Mono.empty();

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("Should reject request with 401 UNAUTHORIZED when token is malformed or invalid")
    void shouldReturnUnauthorizedWhenTokenIsInvalidOrTampered() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        GatewayFilterChain chain = ex -> Mono.empty();

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("Should reject request with 401 UNAUTHORIZED when token has expired")
    void shouldReturnUnauthorizedWhenTokenIsExpired() {
        String expiredToken = createToken("user@example.com", -10000);
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        GatewayFilterChain chain = ex -> Mono.empty();

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("Should strip spoofed X-User-* headers and forward verified subject; never invent dummy user ID")
    void shouldStripSpoofedHeadersAndForwardVerifiedEmailWhenTokenHasSubjectOnly() {
        String token = createToken("verified.courier@swiftdispatch.com", 3600000);

        // Client attempts to spoof X-User-* headers
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-User-Email", "attacker@spoofed.com")
                .header("X-User-Id", "9999")
                .header("X-User-Role", "ADMIN")
                .header("X-User-Roles", "SUPERUSER")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicBoolean chainInvoked = new AtomicBoolean(false);
        AtomicReference<ServerHttpRequest> downstreamRequestRef = new AtomicReference<>();

        GatewayFilterChain chain = ex -> {
            chainInvoked.set(true);
            downstreamRequestRef.set(ex.getRequest());
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(chainInvoked).isTrue();
        ServerHttpRequest downstreamRequest = downstreamRequestRef.get();
        assertThat(downstreamRequest).isNotNull();

        // Verified subject must be propagated
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Email"))
                .isEqualTo("verified.courier@swiftdispatch.com");

        // Spoofed identity headers must have been stripped
        // And since the JWT had subject-only, X-User-Id must NOT be fabricated!
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Id")).isNull();
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Role")).isNull();
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Roles")).isNull();
    }

    @Test
    @DisplayName("Should forward verified userId and role when actually present in token claims")
    void shouldForwardVerifiedUserIdAndRoleWhenPresentInTokenClaims() {
        SecretKey key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        Date now = new Date();
        String tokenWithClaims = Jwts.builder()
                .subject("admin@swiftdispatch.com")
                .claim("userId", "101")
                .claim("role", "ROLE_ADMIN")
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 3600000))
                .signWith(key)
                .compact();

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenWithClaims)
                .header("X-User-Id", "spoofed-999")
                .header("X-User-Role", "SPOOFED_ROLE")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicReference<ServerHttpRequest> downstreamRequestRef = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            downstreamRequestRef.set(ex.getRequest());
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        ServerHttpRequest downstreamRequest = downstreamRequestRef.get();
        assertThat(downstreamRequest).isNotNull();
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Email")).isEqualTo("admin@swiftdispatch.com");
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Id")).isEqualTo("101");
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Role")).isEqualTo("ROLE_ADMIN");
    }

    @Test
    @DisplayName("Should permit unauthenticated GET requests to public tracking endpoint without Authorization header")
    void shouldPermitUnauthenticatedPublicTrackingGet() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/tracking/SD-48291")
                .header("X-User-Id", "spoofed-999")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicBoolean chainInvoked = new AtomicBoolean(false);
        AtomicReference<ServerHttpRequest> downstreamRequestRef = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            chainInvoked.set(true);
            downstreamRequestRef.set(ex.getRequest());
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(chainInvoked).isTrue();
        ServerHttpRequest downstreamRequest = downstreamRequestRef.get();
        assertThat(downstreamRequest).isNotNull();
        // Spoofed headers must be stripped even on public tracking
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Id")).isNull();
    }

    @Test
    @DisplayName("Should permit unauthenticated GET requests to stripped tracking endpoint without Authorization header")
    void shouldPermitUnauthenticatedStrippedTrackingGet() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/tracking/SD-48291")
                .header("X-User-Id", "spoofed-999")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicBoolean chainInvoked = new AtomicBoolean(false);
        AtomicReference<ServerHttpRequest> downstreamRequestRef = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            chainInvoked.set(true);
            downstreamRequestRef.set(ex.getRequest());
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(chainInvoked).isTrue();
        ServerHttpRequest downstreamRequest = downstreamRequestRef.get();
        assertThat(downstreamRequest).isNotNull();
        assertThat(downstreamRequest.getHeaders().getFirst("X-User-Id")).isNull();
    }

    @Test
    @DisplayName("Should reject unauthenticated POST requests to tracking endpoint with 401 UNAUTHORIZED")
    void shouldRejectUnauthenticatedTrackingPost() {
        MockServerHttpRequest request = MockServerHttpRequest.post("/api/tracking/update").build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        GatewayFilterChain chain = ex -> Mono.empty();

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("Phase 6C Security: Should block internal endpoint requests through gateway with 404 NOT_FOUND even with valid JWT")
    void shouldBlockInternalEndpointsThroughGatewayWithValidJwt() {
        String token = createToken("admin@swiftdispatch.com", 3600000);
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments/internal/assignment/SD-48291")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicBoolean chainInvoked = new AtomicBoolean(false);
        GatewayFilterChain chain = ex -> {
            chainInvoked.set(true);
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(chainInvoked).isFalse();
    }

    @Test
    @DisplayName("Phase 6C Security: Should block unauthenticated internal endpoint requests through gateway with 404 NOT_FOUND")
    void shouldBlockInternalEndpointsThroughGatewayUnauthenticated() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments/internal/assignment/SD-48291")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicBoolean chainInvoked = new AtomicBoolean(false);
        GatewayFilterChain chain = ex -> {
            chainInvoked.set(true);
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(chainInvoked).isFalse();
    }

    @Test
    @DisplayName("Phase 6C Security: Should strip client-supplied X-Internal-Secret header")
    void shouldStripClientSuppliedInternalSecretHeader() {
        String token = createToken("user@example.com", 3600000);
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/shipments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-Internal-Secret", "spoofed-secret-key")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        AtomicReference<ServerHttpRequest> downstreamRequestRef = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            downstreamRequestRef.set(ex.getRequest());
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        ServerHttpRequest downstream = downstreamRequestRef.get();
        assertThat(downstream).isNotNull();
        assertThat(downstream.getHeaders().getFirst("X-Internal-Secret")).isNull();
    }
}

# SwiftDispatch — Phase 2: Gateway & Service Discovery Alignment Report

## Executive Summary
Phase 2 (Gateway & Service Discovery Alignment) is complete. The SwiftDispatch API Gateway has been transitioned from brittle, hardcoded localhost URLs to Eureka-based service discovery routing (`lb://<service-name>`) using Spring Cloud LoadBalancer. Duplicate CORS configurations were eliminated in favor of a single, parameterizable `CorsWebFilter` bean with explicit method and header whitelists. The JWT gateway filter was hardened against HTTP header spoofing, stripping untrusted client-supplied identity headers and forwarding only cryptographically verified claims downstream without fabricating artificial user IDs.

All automated tests across all 6 backend services pass with zero failures (9/9 tests in `api-gateway`, 1/1 in `auth-service`, 1/1 in `shipment-service`, 1/1 in `tracking-service`, 1/1 in `notification-service`, and 1/1 in `eureka-server`).

---

## 1. Objectives & Implementation Decisions

### 1.1 Eureka Load-Balanced Gateway Routing
- **Problem:** `application.properties` previously routed to static localhost URLs (`http://localhost:8081`, `http://localhost:8082`, etc.), preventing dynamic scaling, load balancing, and service discovery via Eureka. Additionally, `api-gateway/pom.xml` was missing `spring-cloud-starter-loadbalancer`, which caused Spring Cloud Gateway to fail when attempting to resolve `lb://` destinations.
- **Remediation:**
  - Added `org.springframework.cloud:spring-cloud-starter-loadbalancer` to `api-gateway/pom.xml`.
  - Replaced static URIs with Eureka application IDs matching each service's `spring.application.name`:
    - `/api/auth/**` -> `lb://auth-service` (with `StripPrefix=1`)
    - `/api/shipments/**` -> `lb://shipment-service` (with `StripPrefix=1` and `Jwt`)
    - `/api/tracking/**` -> `lb://tracking-service` (with `StripPrefix=1` and `Jwt`)
    - `/api/notifications/**` -> `lb://notification-service` (with `StripPrefix=1` and `Jwt`)
  - Preserved path stripping: `StripPrefix=1` strips `/api`, leaving `/auth/**`, `/shipments/**`, `/tracking/**`, and `/notifications/**`, which cleanly match the downstream `@RequestMapping` paths on all backend controllers.

### 1.2 Unified CORS Configuration
- **Problem:** CORS was configured simultaneously in two places:
  1. `application.properties` via `spring.cloud.gateway.server.webflux.globalcors.*`
  2. `CorsConfig.java` via a `CorsWebFilter` bean
  This dual configuration causes Spring WebFlux to apply CORS headers twice, producing duplicate `Access-Control-Allow-Origin: http://localhost:5173, http://localhost:5173` headers that modern browsers reject.
- **Remediation:**
  - Removed all `spring.cloud.gateway.server.webflux.globalcors.*` properties from `application.properties`.
  - Established `CorsConfig.java` as the single source of truth.
  - Added configurable origins via `${cors.allowed-origins:http://localhost:5173}` supporting comma-separated origin lists.
  - Allowed only necessary methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`.
  - Allowed only necessary headers: `Authorization`, `Content-Type`, `Accept`, `Origin`, `X-Requested-With`.
  - Exposed headers: `Authorization`.
  - Maintained `allowCredentials(true)` and set preflight cache `maxAge(3600L)`.

### 1.3 Safe Identity Propagation & Spoofing Prevention
- **Problem:** The original `JwtGatewayFilterFactory` only verified the token signature but did not strip incoming client-supplied identity headers. An external attacker could send requests with fake headers such as `X-User-Email: victim@company.com` or `X-User-Id: 1`. Additionally, downstream services might have expected fabricated IDs even though `auth-service` only embeds an email subject in its tokens.
- **Remediation in `JwtGatewayFilterFactory.java`:**
  - Mutated incoming request headers to explicitly **strip** `X-User-Email`, `X-User-Id`, `X-User-Role`, and `X-User-Roles` before forwarding.
  - Extracted the cryptographically verified `Claims` payload from the validated token.
  - Injected verified subject into `X-User-Email`.
  - Forwarded `X-User-Id` **only** if the claim is present in the token payload (e.g. `userId` or `id`); never fabricates or invents dummy user IDs when the token contains only an email subject.
  - Forwarded `X-User-Role` **only** if present in claims (`role` or `roles`).
  - Added a parameterized constructor and setter to allow isolated, fast unit testing without Spring context overhead.

---

## 2. Security Boundaries & Remaining Limitations

> [!IMPORTANT]
> Gateway-level sanitization and header injection is only the first layer of defense. The following security boundaries remain open and must be addressed in subsequent phases:

1. **Direct Port Exposure:**
   - Downstream services (`auth-service`: 8081, `shipment-service`: 8082, `tracking-service`: 8083, `notification-service`: 8084) currently bind directly to host network interfaces without mutual TLS (mTLS), network isolation, or firewalling.
   - If a client bypasses the API Gateway and makes direct calls to port 8082, the gateway's header stripping and JWT verification are completely bypassed.
2. **Absence of Downstream Trust Verification:**
   - Downstream services currently do not inspect or verify whether incoming requests originated from the API Gateway (e.g. via an internal HMAC shared-secret header, mTLS certificate, or internal JWT).
   - In Phase 3/4, downstream microservices must enforce token or identity validation or verify gateway authenticity.
3. **Token Claim Limitations:**
   - Currently, `auth-service`'s `JwtUtil.generateToken(email)` only stores `email` in the `sub` claim. No `userId` or `role` is stored in the token yet.
   - For downstream services to perform user-specific queries by database ID without querying `auth-service` over the network, `auth-service` should be enhanced in Phase 3 to include `userId` and `role` claims in the JWT.

---

## 3. Files Changed or Added

| File | Status | Description |
|---|---|---|
| `api-gateway/pom.xml` | Modified | Added `spring-cloud-starter-loadbalancer` and `reactor-test` (test scope). |
| `api-gateway/src/main/resources/application.properties` | Modified | Converted routes to `lb://` URIs; removed duplicate CORS properties; added `cors.allowed-origins`. |
| `api-gateway/src/main/java/com/swiftdispatch/gateway/config/CorsConfig.java` | Modified | Configured single CORS filter bean with configurable origins, whitelisted headers, and methods. |
| `api-gateway/src/main/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactory.java` | Modified | Strips spoofable `X-User-*` headers; propagates verified `X-User-Email`; propagates `X-User-Id`/`X-User-Role` only if present. |
| `api-gateway/src/test/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactoryTest.java` | Created | 6 unit tests covering 401 on missing/malformed/expired tokens, header stripping, and claim forwarding. |
| `api-gateway/src/test/java/com/swiftdispatch/gateway/config/GatewayRouteAndCorsConfigTest.java` | Created | 2 integration tests verifying `lb://` route definitions, path predicates, filters, and CORS bean. |

---

## 4. Verification & Test Execution Results

All commands were executed in the project workspace with actual results recorded:

### 4.1 API Gateway Test Suite
```bash
cd c:\Users\ayith\Downloads\BACKEND\api-gateway
.\mvnw.cmd test
```
**Result: BUILD SUCCESS**
- Tests run: 9, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 10.404 s
- **Passed tests:**
  - `ApiGatewayApplicationTests.contextLoads()`
  - `GatewayRouteAndCorsConfigTest.shouldConfigureEurekaLoadBalancedRoutes()`
  - `GatewayRouteAndCorsConfigTest.shouldConfigureCorsWebFilterBean()`
  - `JwtGatewayFilterFactoryTest.shouldReturnUnauthorizedWhenAuthorizationHeaderMissing()`
  - `JwtGatewayFilterFactoryTest.shouldReturnUnauthorizedWhenAuthorizationHeaderDoesNotStartWithBearer()`
  - `JwtGatewayFilterFactoryTest.shouldReturnUnauthorizedWhenTokenIsInvalidOrTampered()`
  - `JwtGatewayFilterFactoryTest.shouldReturnUnauthorizedWhenTokenIsExpired()`
  - `JwtGatewayFilterFactoryTest.shouldStripSpoofedHeadersAndForwardVerifiedEmailWhenTokenHasSubjectOnly()`
  - `JwtGatewayFilterFactoryTest.shouldForwardVerifiedUserIdAndRoleWhenPresentInTokenClaims()`

### 4.2 Downstream Service Test Suites (Regression Check)
```bash
# auth-service
cd c:\Users\ayith\Downloads\BACKEND\auth-service; .\mvnw.cmd test
# Result: Tests run: 1, Failures: 0, Errors: 0, Skipped: 0 (BUILD SUCCESS)

# eureka-server
cd c:\Users\ayith\Downloads\BACKEND\eureka-server; .\mvnw.cmd test
# Result: Tests run: 1, Failures: 0, Errors: 0, Skipped: 0 (BUILD SUCCESS)

# shipment-service
cd c:\Users\ayith\Downloads\BACKEND\shipment-service; .\mvnw.cmd test
# Result: Tests run: 1, Failures: 0, Errors: 0, Skipped: 0 (BUILD SUCCESS)

# tracking-service
cd c:\Users\ayith\Downloads\BACKEND\tracking-service; .\mvnw.cmd test
# Result: Tests run: 1, Failures: 0, Errors: 0, Skipped: 0 (BUILD SUCCESS)

# notification-service
cd c:\Users\ayith\Downloads\BACKEND\notification-service; .\mvnw.cmd test
# Result: Tests run: 1, Failures: 0, Errors: 0, Skipped: 0 (BUILD SUCCESS)
```

---

## 5. Unverified Items & Next Steps for Phase 3

- **Full Microservice Cluster End-to-End Runtime:** All 6 services were verified independently via test configurations with isolated H2 databases and disabled external discovery. Simultaneous end-to-end execution with real PostgreSQL containers and live Eureka registration requires containerized or multi-process local orchestration (Docker Compose).
- **Phase 3 Preview:**
  - Align frontend API service calls (`FleetFlow/frontend/src/lib`) with gateway routes (`/api/shipments`, `/api/tracking`, `/api/notifications`, `/api/auth`).
  - Upgrade `auth-service` token generation to embed `userId` and `role` claims into the JWT.
  - Update downstream controllers and service repositories to associate data models with verified user identities.

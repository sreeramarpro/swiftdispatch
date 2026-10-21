# SwiftDispatch — Phase 6A / 6A.1: Real-Time Tracking Foundation & Security Audit Report

**Date:** October 21, 2026  
**Status:** Complete, Live-Verified, and Audited  
**Stack:** Spring Boot 4.1.1 / Spring Cloud Gateway / STOMP WebSocket / React 19 / Vite / Leaflet / @stomp/stompjs  
**Product Branding:** SwiftDispatch  

---

## 1. Executive Summary

Phase 6A established and Phase 6A.1 rigorously audited the real-time logistics telemetry pipeline for **SwiftDispatch**. 
Prior to this phase, tracking updates required either manual browser refreshes or periodic REST polling against `GET /api/tracking/{trackingNumber}`. In Phase 6A and 6A.1:
1. **Live TCP WebSocket Telemetry:** `tracking-service` was upgraded with native Spring WebSocket and STOMP message brokering (`@EnableWebSocketMessageBroker`). Live event delivery from REST endpoints and WebSocket clients was verified end-to-end on live TCP ports with real embedded Tomcat servers.
2. **Gateway WebSocket Routing:** `api-gateway` routes `/ws/tracking/**, /ws/**` to `lb://tracking-service`, proxying HTTP `Upgrade: websocket` handshakes cleanly while keeping downstream microservice ports unexposed to external networks.
3. **Authentication Boundary Compatibility:** Established that browser-native WebSocket handshakes cannot pass custom `Authorization` HTTP headers. Therefore, the Gateway appropriately bypasses HTTP-level JWT filtering on WebSocket handshakes, delegating authentication to the STOMP protocol level (`CONNECT` frame native headers) where `WebSocketAuthChannelInterceptor` enforces strict cryptographic token verification.
4. **Security & Privacy Audit:** Confirmed cryptographic JWT validation, public topic privacy boundaries (zero customer PII in telemetry broadcasts), and coordinate range checks (`-90 <= lat <= 90`, `-180 <= lng <= 180`). Formally identified and documented an architectural authorization risk: current microservices lack courier-to-shipment assignment validation.
5. **Test & Verification Coverage:** Automated test suites expanded to **65 backend tests across all 6 services** and **12 frontend tests**, totaling **77 / 77 passing tests (100% pass rate)**, along with a clean production Vite build.

---

## 2. WebSocket Connection & Gateway Architecture

### 2.1 Endpoint Configuration
- **Primary STOMP Endpoint:** `/ws/tracking` in [`WebSocketConfig.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/config/WebSocketConfig.java).
- **Fallback Root Endpoint:** `/ws` in [`WebSocketConfig.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/config/WebSocketConfig.java).
- **Broker Destinations:** `/topic` (public broadcasts) and `/queue` (user-specific private queues).
- **Application Prefix:** `/app` (inbound controller mapping for courier updates).
- **User Destination Prefix:** `/user`.

### 2.2 Client URL Resolution & Environments
The frontend URL resolver [`getWebSocketUrl()`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/lib/trackingWebSocket.ts) supports three operational environments:
1. **Local Development:** Default API base `http://localhost:8080/api` translates dynamically to `ws://localhost:8080/ws/tracking`.
2. **Production HTTPS/WSS:** Configured `VITE_API_BASE_URL=https://api.swiftdispatch.com/api` translates to `wss://api.swiftdispatch.com/ws/tracking`.
3. **Relative Reverse-Proxy Paths:** If `VITE_API_BASE_URL=/api` (common behind Nginx/ALB ingress), the resolver checks `window.location` to derive `${protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/tracking`.
4. **Explicit Override:** Respects `VITE_WS_URL` if explicitly set.

### 2.3 Gateway Handshake & JWT Filter Interaction
- **Handshake Mechanism:** Standard browser `new WebSocket(url)` cannot transmit custom HTTP request headers (like `Authorization: Bearer <jwt>`).
- **Gateway Configuration:** In [`api-gateway/src/main/resources/application.properties`](file:///C:/Users/ayith/Downloads/BACKEND/api-gateway/src/main/resources/application.properties), Route `[4]` (`tracking-websocket`) routes `Path=/ws/tracking/**, /ws/**` to `lb://tracking-service` without the HTTP `Jwt` filter.
- **Security Delegation:** The HTTP upgrade handshake passes through the Gateway to `tracking-service`. STOMP protocol authentication is performed immediately on the STOMP `CONNECT` frame via `WebSocketAuthChannelInterceptor`.
- **Port Isolation:** End-users and courier clients interact exclusively with the API Gateway on port 8080. Microservices (`auth-service`: 8081, `shipment-service`: 8082, `tracking-service`: 8083, `notification-service`: 8084, `eureka-server`: 8761) remain internal and inaccessible directly from the internet.
- **Allowed Origins:** Both Gateway and Tracking Service configure `cors.allowed-origins=${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:3000}`. Handshakes with `Origin: http://localhost:5173` are explicitly accepted.

---

## 3. End-to-End Live Event Flow Verification

Live end-to-end event flow was implemented and verified against running embedded Tomcat servers on real TCP ports via [`LiveWebSocketEventFlowIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/LiveWebSocketEventFlowIntegrationTest.java):

```
+------------------------------------+
|  Live Event Flow Validation Steps  |
+------------------------------------+

1. GUEST CLIENT (Anonymous)
   |
   +---> Connects over real TCP: ws://localhost:{port}/ws/tracking
   +---> Sends STOMP CONNECT (No Authorization header) -> Handshake & Connect OK
   +---> Subscribes to /topic/tracking/SWIFT-LIVE-001

2. COURIER REST UPDATE
   |
   +---> Sends HTTP POST /tracking/update with Authorization: Bearer <courierToken>
   +---> Payload: { trackingNumber: "SWIFT-LIVE-001", lat: 12.9716, lng: 77.5946, status: "In Transit" }
   +---> TrackingService persists event to database (verified: 1 row persisted)
   +---> SimpMessagingTemplate broadcasts PublicTrackingEventMessage to /topic/tracking/SWIFT-LIVE-001

3. WEBSOCKET EVENT DELIVERY
   |
   +---> Real TCP STOMP client receives live message on /topic/tracking/SWIFT-LIVE-001
   +---> Verified fields: trackingNumber, lat, lng, location, status, timestamp

4. WEBSOCKET-ORIGINATED COURIER UPDATE
   |
   +---> Authenticated Courier connects with Authorization: Bearer <courierToken>
   +---> Sends STOMP frame to /app/tracking/update with SWIFT-LIVE-002 coordinates
   +---> Coordinates validated (-90 <= lat <= 90, -180 <= lng <= 180)
   +---> TrackingService persists event to database
   +---> Subscriber receives live broadcast

5. INVALID COORDINATE REJECTION
   |
   +---> Courier sends latitude 150.0 (out of bounds)
   +---> MethodArgumentNotValidException caught, update rejected, database unchanged, NO broadcast

6. UNAUTHORIZED CUSTOMER REJECTION
   |
   +---> Customer (role: CUSTOMER) sends message to /app/tracking/update
   +---> WebSocketAuthChannelInterceptor throws AccessDeniedException
   +---> Connection closed by server, database unchanged, NO broadcast
```

### 3.1 Frontend Dynamic Rendering Verification
In [`TrackShipment.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/pages/TrackShipment.tsx):
- When a live event arrives via `useTrackingStream`, `handleLiveUpdate` updates the component state.
- `lastUpdated` is updated to the event's timestamp.
- The live status badge shows `"LIVE TELEMETRY"` with a pulsing green indicator.
- The Leaflet map extracts the new `[latitude, longitude]` coordinates and re-renders the courier marker and route polyline in real time without triggering a full page reload or loss of client state.

---

## 4. Security & Privacy Audit Findings

### 4.1 Token & Cryptographic Claim Validation
- **Algorithm & Signature:** HMAC-SHA 256 keys (minimum 256 bits) verified in both `JwtAuthInterceptor` (REST) and `WebSocketAuthChannelInterceptor` (STOMP).
- **Expiration:** Tokens are validated against `exp` claim via `io.jsonwebtoken.Jwts.parser()`. Expired tokens are immediately rejected.
- **Identity Forgery Protection:** Server-side `StompPrincipal` is constructed strictly from validated cryptographic claims (`sub`, `userId`, `role`). Client-supplied user headers or attempt to forge identities are discarded.

### 4.2 Role-Based Access Control (RBAC)
- **Courier Update Endpoint (`/app/tracking/update` & `POST /api/tracking/update`):** Enforces role check `principal.isCourier() || principal.isAdmin()`. Customers and unauthenticated users receive `AccessDeniedException` / 403 Forbidden.
- **Private Queues (`/queue/**`, `/user/**`):** Requires authenticated `StompPrincipal`. Unauthenticated subscriptions are rejected.
- **Public Topic Subscriptions (`/topic/tracking/**`):** Permitted for unauthenticated guest clients to support public shipment tracking without user login.

### 4.3 Privacy & PII Boundary Audit
- **Contract Inspection:** Inspected `PublicTrackingEventMessage.java` and `PublicTrackingResponse.java`.
- **Verdict:** Clean. Neither contract contains customer names, recipient contact numbers, street addresses, billing details, package descriptions, or customer account IDs. Only physical coordinates, hub names, status strings, timestamps, and tracking numbers are transmitted.

### 4.4 Tracking Number Enumeration Risk Assessment
- When querying non-existent tracking numbers, `getPublicTrackingSummary` returns a default `"Processing"` / `"Origin Distribution Hub"` response with an empty history list rather than throwing a distinct 404 error or revealing internal shipment state.
- **Finding:** Attackers cannot deduce whether a tracking number is registered in the database solely by inspecting the response structure.

### 4.5 Critical Security Risk Identified: Unconstrained Courier Assignment
> [!WARNING]
> **Audit Finding (Architectural Gap):**  
> While location updates are strictly restricted to users with the `COURIER` or `ADMIN` role, **there is currently no courier-to-shipment assignment relationship in the system**.  
> Any authenticated courier can submit GPS updates for *any* tracking number. Neither `Shipment` (in `shipment-service`) nor `TrackingEvent` (in `tracking-service`) stores an assigned `courierId`.  
> **Recommended Fix for Phase 6B:** Introduce an `assignedCourierId` column in `Shipment`, and an inter-service check or signed assignment token verifying that the authenticated courier is assigned to that specific shipment before accepting location updates.

---

## 5. Verification Matrix: Tested vs. Live Verified vs. Blockers

| Verification Scope | Execution Environment | Status | Evidence / Notes |
| :--- | :--- | :---: | :--- |
| **REST-to-WebSocket Delivery** | Real TCP Tomcat (`LiveWebSocketEventFlowIntegrationTest`) | **VERIFIED LIVE** | Port dynamically bound, STOMP subscriber received broadcast from REST update |
| **STOMP /app/update Delivery** | Real TCP Tomcat (`LiveWebSocketEventFlowIntegrationTest`) | **VERIFIED LIVE** | Authenticated courier update broadcast and persisted |
| **Coordinate Validation** | Real TCP Tomcat (`LiveWebSocketEventFlowIntegrationTest`) | **VERIFIED LIVE** | `lat=150.0` rejected by validator, no broadcast |
| **Unauthorized Role Rejection** | Real TCP Tomcat (`LiveWebSocketEventFlowIntegrationTest`) | **VERIFIED LIVE** | Role `CUSTOMER` rejected with `AccessDeniedException`, connection terminated |
| **STOMP Native Header Auth** | Spring ChannelInterceptor (`WebSocketTrackingIntegrationTest`) | **VERIFIED** | Validated JWT claims, verified StompPrincipal creation |
| **Gateway Route Matching** | Gateway Route Locator (`GatewayRouteAndCorsConfigTest`) | **VERIFIED** | `/ws/tracking/**, /ws/**` mapped to `lb://tracking-service` without JWT filter |
| **Frontend Live Map Updates** | Node unit tests + Build | **VERIFIED** | Coordinates extracted, PII exclusion verified, Vite build clean |
| **Multi-Process Live Stack** | Standalone daemons via `spring-boot:run` | **BLOCKED ON DB** | `h2` is `<scope>test</scope>` in Maven POMs; runtime daemons require PostgreSQL credentials |

### 5.1 Host PostgreSQL Status
- Host machine runs PostgreSQL 17 on port 5432 with `scram-sha-256` password authentication.
- No developer password is configured in `$env:POSTGRES_USER` or `$env:POSTGRES_PASSWORD`.
- In accordance with instructions: No passwords were guessed, authentication files were not altered, and secrets were not committed.
- All live verification was performed using isolated in-memory embedded Tomcat and H2 test profiles.

---

## 6. Complete Test Execution Summary

All test suites across the entire SwiftDispatch ecosystem passed cleanly with zero failures and zero errors:

| Component | Test Suite | Tests Run | Result | Exit Code |
| :--- | :--- | :---: | :---: | :---: |
| **`tracking-service`** | `LiveWebSocketEventFlowIntegrationTest` (Real TCP) | 4 | **PASSED** | 0 |
| | `WebSocketTrackingIntegrationTest` (STOMP Security) | 8 | **PASSED** | 0 |
| | `TrackingControllerTest` (REST Endpoints) | 5 | **PASSED** | 0 |
| | `TrackingServiceIntegrationTest` (JPA & Logic) | 3 | **PASSED** | 0 |
| | `TrackingServiceApplicationTests` (Context) | 1 | **PASSED** | 0 |
| | *Service Total* | **21** | **21 / 21 Passed** | **0** |
| **`api-gateway`** | `GatewayRouteAndCorsConfigTest` (Routes & CORS) | 3 | **PASSED** | 0 |
| | `JwtGatewayFilterFactoryTest` (JWT Filter) | 8 | **PASSED** | 0 |
| | `ApiGatewayApplicationTests` (Context) | 1 | **PASSED** | 0 |
| | *Service Total* | **12** | **12 / 12 Passed** | **0** |
| **`auth-service`** | Auth controller, JWT util, registration/login integration | **11** | **11 / 11 Passed** | **0** |
| **`shipment-service`** | Shipment CRUD, status transitions, ownership RBAC | **11** | **11 / 11 Passed** | **0** |
| **`notification-service`**| Notification listing, creation, mark-as-read | **9** | **9 / 9 Passed** | **0** |
| **`eureka-server`** | Registry startup & context | **1** | **1 / 1 Passed** | **0** |
| **Backend Total** | Full Spring Boot Microservice Test Suite | **65** | **65 / 65 Passed** | **0** |
| **Frontend Tests** | Node test runner (`trackingWebSocket`, `apiClient`) | **12** | **12 / 12 Passed** | **0** |
| **Frontend Production Build** | Vite v8.3.0 production bundle | — | **0 Errors (913ms)** | **0** |
| **Grand Total** | Full Stack Quality Gate | **77** | **77 / 77 Passed** | **0** |

---

## 7. Recommendations for Phase 6B
1. **Shipment-to-Courier Binding:** Add `assignedCourierId` to the shipment domain to prevent couriers from posting coordinates to shipments not assigned to them.
2. **High-Throughput Broker Ingestion:** Introduce Kafka or RabbitMQ topics for decoupling telemetry ingestion from database persistence.
3. **In-Memory Caching:** Add Redis caching for courier latest-known locations to serve tracking maps without hammering the relational database.

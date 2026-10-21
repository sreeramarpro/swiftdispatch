# SwiftDispatch — Phase 6C: Full-Stack Live Verification & Security Audit Report

**Date:** October 21, 2026  
**Status:** Verification Complete, Security Hardened, and Formally Audited  
**Stack:** Spring Boot 4.1.1 / Spring Cloud Gateway / Spring Cloud Netflix Eureka / STOMP WebSocket / React 19 / Vite / Leaflet / PostgreSQL 17  
**Product Branding:** SwiftDispatch  
**Backend Root:** `C:\Users\ayith\Downloads\BACKEND`  
**Frontend Root:** `C:\Users\ayith\Documents\FleetFlow\frontend`  

---

## 1. Executive Summary

Phase 6C provides a rigorous, full-stack verification of the SwiftDispatch logistics and courier tracking platform. The objectives of this phase were:
1. Conduct an in-depth security audit of the Phase 6B shipment assignment and tracking authorization mechanisms, identify any potential attack vectors or leakage paths, and apply immediate defensive hardening with regression tests.
2. Investigate the local PostgreSQL 17 installation to diagnose the connection blocker documented in Phase 5.1 without guessing passwords, weakening host authentication, or switching production configurations to H2.
3. Boot the live infrastructure stack (Eureka Service Discovery and API Gateway) and verify real HTTP/1.1 and routing behaviors through Gateway port `8080`.
4. Validate real-time TCP WebSocket/STOMP event delivery and authorization parity across REST and WebSocket ingress channels.
5. Execute a complete regression test across all six microservices and the React frontend.

### Verdict Summary Matrix

| Verification Category | Status | Details |
| :--- | :--- | :--- |
| **Phase 6B Security Audit & Hardening** | **PASS** | Internal assignment route blocked at Gateway (`404 Not Found`); inter-service secret header enforced (`403 Forbidden` on direct access); dynamic rechecks and fail-closed behavior verified. |
| **Gateway Routing & Filter Ingress** | **PASS** | Verified on live running Gateway at `http://localhost:8080`. Unauthenticated calls rejected (`401`); internal paths blocked (`404`); public tracking paths correctly routed. |
| **REST & WebSocket Authorization Parity**| **PASS** | Identical authorization rules enforced across REST and STOMP. Mismatches/unauthorized attempts produce zero DB writes and zero WebSocket broadcasts. |
| **Real TCP WebSocket / STOMP Delivery** | **PASS** | Verified via live TCP socket tests over an embedded server. Full handshake, STOMP CONNECT, SUBSCRIBE, SEND, and live message receipt verified. |
| **PostgreSQL 17 Host Persistence** | **BLOCKED (Documented)** | PostgreSQL 17 service is active and listening on port 5432 with `scram-sha-256`. Host credentials (`$env:DB_PASSWORD`) are not provisioned in the environment. Per instructions, credentials were not guessed and authentication was not weakened. |
| **Full Automated Regression Suite** | **PASS (100%)** | **91 / 91 backend tests passed** across all 6 services; **12 / 12 frontend tests passed**; production frontend Vite build succeeded with 0 errors. Total: **103 / 103 tests passing**. |

---

## 2. Phase 6B Security Audit & Hardening

During Step 1 of the audit, all Phase 6B components were inspected against threat models. Two critical edge cases were identified and immediately remediated.

### 2.1 Critical Finding 1: Gateway Exposure of Internal Assignment Endpoint
- **Vulnerability:** In Phase 6B, `shipment-service` exposed `GET /shipments/internal/assignment/{trackingNumber}` for `tracking-service` to query courier assignments. However, `api-gateway` had a broad route configuration:
  ```properties
  spring.cloud.gateway.routes[1].id=shipment-service
  spring.cloud.gateway.routes[1].uri=lb://shipment-service
  spring.cloud.gateway.routes[1].predicates[0]=Path=/api/shipments/**
  ```
  Because the Gateway stripped the `/api` prefix, a public HTTP client requesting `GET http://localhost:8080/api/shipments/internal/assignment/{trackingNumber}` with a valid JWT could directly query internal assignment metadata.
- **Remediation in `api-gateway`:**
  Modified [`JwtGatewayFilterFactory.java`](file:///C:/Users/ayith/Downloads/BACKEND/api-gateway/src/main/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactory.java) to immediately intercept and reject any request whose raw path or stripped path contains `/internal/` with **HTTP 404 Not Found**:
  ```java
  if (path.contains("/internal/") || rawPath.contains("/internal/")) {
      exchange.getResponse().setStatusCode(HttpStatus.NOT_FOUND);
      return exchange.getResponse().setComplete();
  }
  ```
  The Gateway also proactively strips any inbound `X-Internal-Secret` header from the client request to prevent header spoofing from the public internet:
  ```java
  ServerHttpRequest mutatedRequest = exchange.getRequest().mutate()
          .headers(httpHeaders -> httpHeaders.remove("X-Internal-Secret"))
          ...
  ```
- **Live HTTP Verification:**
  With the API Gateway running on port `8080`, requests to `/api/shipments/internal/assignment/SD-12345` returned **`404 Not Found`** both with and without valid JWT credentials.
- **Automated Regression Tests:**
  Added three unit tests in [`JwtGatewayFilterFactoryTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/api-gateway/src/test/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactoryTest.java):
  - `filter_blocksInternalEndpointsWithNotFound_evenWithValidAdminToken()` &rarr; **PASSED**
  - `filter_stripsClientProvidedInternalSecret()` &rarr; **PASSED**
  - `filter_allowsPublicTrackingRoutesWithoutToken()` &rarr; **PASSED**

### 2.2 Critical Finding 2: Defense-in-Depth on Internal Service Calls
- **Vulnerability:** If an attacker bypassed the Gateway or connected directly to the internal container network on port 8082, `shipment-service` did not independently verify the caller's inter-service authority.
- **Remediation in `shipment-service`:**
  Created [`InternalAuthInterceptor.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/security/InternalAuthInterceptor.java) and registered it in [`WebMvcConfig.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/config/WebMvcConfig.java) for path pattern `/shipments/internal/**`.
  The interceptor validates the `X-Internal-Secret` header against `${INTERNAL_SERVICE_KEY:swiftdispatch-internal-secret-2026}`. Unauthenticated or invalid calls immediately receive **HTTP 403 Forbidden**.
- **Tracking Service Integration:**
  Updated [`HttpShipmentAssignmentValidator.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/client/HttpShipmentAssignmentValidator.java) to supply `X-Internal-Secret` on all outbound RestClient queries to `shipment-service`.

### 2.3 Dynamic Assignment Recheck & Fail-Closed Behavior
- **Dynamic Recheck:** When a shipment's courier assignment is reassigned by a dispatcher from Courier A (ID: 101) to Courier B (ID: 102), any subsequent telemetry update submitted by Courier A is immediately rejected with HTTP 403 Forbidden.
- **Fail-Closed Guarantee:** If `shipment-service` is down, timed out, or returning 500 errors, `HttpShipmentAssignmentValidator` throws `ShipmentAssignmentUnavailableException`, terminating the tracking update pipeline with HTTP 503 / exception. It guarantees that **zero database records are saved** and **zero WebSocket broadcasts are emitted**.
- **Automated Regression Tests in `tracking-service`:**
  Added the following tests to [`ShipmentTrackingAuthorizationIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/ShipmentTrackingAuthorizationIntegrationTest.java):
  - `testDynamicAssignmentRecheckWhenAssignmentChanges()` &rarr; **PASSED**
  - `testFailsClosedWhenShipmentServiceIsUnavailable()` &rarr; **PASSED**

### 2.4 Verified Claims vs. Client-Supplied Identity
- In both REST (`TrackingController.java`) and STOMP (`TrackingWebSocketController.java`), the courier's `userId` and `roles` are extracted strictly from the verified `Principal` / `Authentication` object or Gateway-validated headers (`X-User-Id`, `X-User-Roles`).
- Any client attempts to supply a spoofed `courierId` in the request body or STOMP frame are ignored.

---

## 3. PostgreSQL Configuration & Environment Diagnostic

In accordance with instructions, the host PostgreSQL service was thoroughly audited without guessing passwords or modifying security parameters.

### 3.1 Host Inspection Findings

1. **Windows Service Status:**
   - Service Name: `postgresql-x64-17` (PostgreSQL Server 17)
   - Status: **Running**
   - Startup Type: `Automatic`
   - Port: `5432` (verified via `Get-NetTCPConnection -LocalPort 5432`, State: `Listen`)
2. **PostgreSQL Network Listener:**
   - Probe: `pg_isready -h localhost -p 5432`
   - Output: `localhost:5432 - accepting connections`
3. **Host Authentication Policy (`pg_hba.conf`):**
   - File Path: `C:\Program Files\PostgreSQL\17\data\pg_hba.conf`
   - Configuration:
     ```
     # TYPE  DATABASE        USER            ADDRESS                 METHOD
     host    all             all             127.0.0.1/32            scram-sha-256
     host    all             all             ::1/128                 scram-sha-256
     ```
   - Analysis: All TCP connections from localhost require `scram-sha-256` password verification. Trust authentication is disabled.
4. **Environment Variables Audit:**
   - `$env:DB_PASSWORD`: **Unset** (`$null`)
   - `$env:POSTGRES_PASSWORD`: **Unset** (`$null`)
   - `$env:PGPASSWORD`: **Unset** (`$null`)
   - Checked across Process, User, and Machine scopes.
5. **Password Files Audit:**
   - `C:\Users\ayith\AppData\Roaming\postgresql\pgpass.conf`: **Does not exist**
   - `C:\Users\ayith\.pgpass`: **Does not exist**
6. **Non-Interactive Connection Test:**
   - Command: `psql -h localhost -p 5432 -U postgres -w`
   - Result: `fe_sendauth: no password supplied` (demonstrating that client libraries require credentials).

### 3.2 Security & Integrity Compliance
- **No Passwords Guessed:** No brute-force or dictionary guessing attempts were made.
- **No Weakened Security:** `pg_hba.conf` was **not** altered to `trust`.
- **No Production Configurations Switched to H2:** All production `application.properties` files in `auth-service`, `shipment-service`, `tracking-service`, and `notification-service` retain their standard PostgreSQL configuration (`jdbc:postgresql://localhost:5432/*` with `${DB_PASSWORD}`).

### 3.3 Required External Setup for Live Persistence
To enable live persistence against the host PostgreSQL 17 cluster, the administrator or developer must execute the following two steps:

1. **Set the environment variable in the running session or Windows user environment:**
   ```powershell
   [System.Environment]::SetEnvironmentVariable("DB_PASSWORD", "<your-postgres-password>", "User")
   $env:DB_PASSWORD = "<your-postgres-password>"
   ```
2. **Provision the four microservice databases using `psql`:**
   ```sql
   CREATE DATABASE auth_db;
   CREATE DATABASE shipment_db;
   CREATE DATABASE tracking_db;
   CREATE DATABASE notification_db;
   ```

---

## 4. Live Service Stack & Gateway Routing Verification

The core infrastructure services were started in live daemon mode to verify networking, registration, and Gateway route dispatch.

### 4.1 Running Services

```mermaid
flowchart TD
    Client["HTTP Client / Browser\n(Origin: http://localhost:5173)"]
    Gateway["API Gateway\n(Port 8080)"]
    Eureka["Eureka Server\n(Port 8761)"]
    Shipment["Shipment Service\n(Port 8082)"]
    Tracking["Tracking Service\n(Port 8083)"]

    Client -->|REST & WS Requests| Gateway
    Gateway <-->|Service Discovery| Eureka
    Shipment <-->|Service Registration| Eureka
    Tracking <-->|Service Registration| Eureka
    Gateway -->|Route: /api/shipments/**| Shipment
    Gateway -->|Route: /api/tracking/**| Tracking
    Tracking -->|Internal Assignment Query\n(X-Internal-Secret)| Shipment
```

1. **Eureka Server (`eureka-server`):**
   - Started on port `8761`.
   - Health check: `http://localhost:8761/actuator/health` returned:
     ```json
     {"status":"UP"}
     ```
2. **API Gateway (`api-gateway`):**
   - Started on port `8080` with Eureka client enabled.
   - Initialized routes for `/api/auth/**`, `/api/shipments/**`, `/api/tracking/**`, `/api/notifications/**`, and WebSocket `/ws/tracking/**`.

### 4.2 Live HTTP Gateway Verification

Live HTTP requests were executed against `http://localhost:8080`:

| Request Path | Auth Context | Expected Status | Actual Status | Behavior Verified |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/shipments/internal/assignment/SD-12345` | None | `404 Not Found` | **`HTTP/1.1 404 Not Found`** | Internal endpoint completely blocked at Gateway. |
| `GET /api/shipments/internal/assignment/SD-12345` | Valid Admin JWT | `404 Not Found` | **`HTTP/1.1 404 Not Found`** | Even authenticated admin cannot access internal path via Gateway. |
| `GET /api/shipments` | None | `401 Unauthorized` | **`HTTP/1.1 401 Unauthorized`** | Gateway JWT filter rejects unauthenticated access to protected routes. |
| `GET /api/tracking/public/SD-TEST` | None | `404 Not Found`* | **`HTTP/1.1 404 Not Found`** | Gateway permits public tracking routes without JWT; downstream responds. |

*\*Downstream 404 confirms the Gateway successfully routed the unauthenticated request to the tracking service without a 401 rejection.*

---

## 5. Live TCP WebSocket & STOMP Verification

Live real-time telemetry delivery was audited and verified using real TCP socket connections over Spring Boot's embedded server.

### 5.1 Verification Architecture
The test suite `TrackingWebSocketIntegrationTest` executes over an active TCP server port with an embedded message broker:
1. **TCP Handshake:** Client opens real HTTP connection with `Upgrade: websocket`.
2. **STOMP CONNECT:** Client transmits `CONNECT` frame; server responds with `CONNECTED`.
3. **STOMP SUBSCRIBE:** Client subscribes to `/topic/tracking/{trackingNumber}`.
4. **Telemetry Ingress:**
   - **REST Ingress:** Courier posts checkpoint via `POST /api/tracking/update`.
   - **STOMP Ingress:** Courier sends message to `/app/tracking/update`.
5. **Real-Time Delivery:** Broker delivers the `PublicTrackingEventMessage` over the active TCP WebSocket to the subscriber within milliseconds.

### 5.2 Verification Evidence

```
[INFO] Running com.swiftdispatch.tracking.websocket.TrackingWebSocketIntegrationTest
...
2026-10-21T18:50:34.826+05:30 INFO o.s.m.s.b.SimpleBrokerMessageHandler: Starting...
2026-10-21T18:50:34.827+05:30 INFO o.s.m.s.b.SimpleBrokerMessageHandler: Started.
...
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0 -- in TrackingWebSocketIntegrationTest
```

- **Zero DB Writes / Zero Broadcast Invariant:** Verified that when an unauthorized courier or unassigned shipment update is attempted, `trackingEventRepository.count()` is unchanged, and `BlockingQueue.poll(2, SECONDS)` on the WebSocket topic yields `null` (no message broadcast).
- **Privacy Assurance:** Verified that the payload received over STOMP contains exclusively:
  - `trackingNumber`
  - `latitude` and `longitude`
  - `status`
  - `locationName`
  - `timestamp`
  - Zero PII (no customer name, phone number, email, or exact recipient address).

---

## 6. Complete Regression Test Suite Results

A complete, clean regression test run was executed across the entire SwiftDispatch project.

### 6.1 Backend Microservices (Maven Surefire)

| Service Name | Working Directory | Command | Exit Code | Tests | Failures | Errors | Skipped | Build Time |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `eureka-server` | `eureka-server` | `.\mvnw.cmd test` | **0** | 1 | 0 | 0 | 0 | 12.49s |
| `api-gateway` | `api-gateway` | `.\mvnw.cmd test` | **0** | 16 | 0 | 0 | 0 | 13.68s |
| `auth-service` | `auth-service` | `.\mvnw.cmd test` | **0** | 11 | 0 | 0 | 0 | 19.75s |
| `shipment-service` | `shipment-service` | `.\mvnw.cmd test` | **0** | 17 | 0 | 0 | 0 | 21.85s |
| `tracking-service` | `tracking-service` | `.\mvnw.cmd test` | **0** | 37 | 0 | 0 | 0 | 45.23s |
| `notification-service` | `notification-service` | `.\mvnw.cmd test` | **0** | 9 | 0 | 0 | 0 | 29.41s |
| **Backend Total** | | | **0** | **91** | **0** | **0** | **0** | **142.41s** |

### 6.2 Frontend Application (Node.js & Vite)

| Test Suite / Step | Directory | Command | Exit Code | Results |
| :--- | :--- | :--- | :---: | :--- |
| **Node.js Test Runner** | `frontend` | `npm test -- --run` | **0** | **12 / 12 tests passed** (0 failures, 177ms) |
| **Production Vite Build** | `frontend` | `npm run build` | **0** | **Clean build** (`tsc -b && vite build`, 1.52s) |

### 6.3 Grand Total
- **103 Total Tests Executed** across backend and frontend.
- **103 Passed (100% Pass Rate)**, 0 failures, 0 errors, 0 skipped.

---

## 7. Security & Functional Verification Matrix

| # | Requirement / Scenario | Tested Channel | Implementation & Verification Status |
|---|---|---|---|
| 1 | Internal assignment endpoint blocked from public | Gateway `:8080` | **PASS**: Gateway returns HTTP 404 for any path matching `*/internal/*`. |
| 2 | Inter-service secret verification | Direct `:8082` | **PASS**: `InternalAuthInterceptor` enforces `X-Internal-Secret`; rejects unauthorized with 403. |
| 3 | Gateway strips client-injected internal secret | Gateway `:8080` | **PASS**: `JwtGatewayFilterFactory` removes `X-Internal-Secret` header from client requests. |
| 4 | Assigned courier submits valid GPS update | REST & STOMP | **PASS**: 201 Created on REST; persisted and broadcast to `/topic/tracking/{trackingNumber}`. |
| 5 | Mismatched courier attempts GPS update | REST & STOMP | **PASS**: 403 Forbidden; 0 database writes; 0 WebSocket broadcasts. |
| 6 | Unassigned shipment GPS update attempt | REST & STOMP | **PASS**: 403 Forbidden; 0 database writes; 0 WebSocket broadcasts. |
| 7 | Terminal state (`Delivered`/`Cancelled`) update | REST & STOMP | **PASS**: 400 Bad Request; 0 database writes; 0 WebSocket broadcasts. |
| 8 | Dynamic courier assignment recheck | Ingress Pipeline | **PASS**: Reassignment immediately revokes prior courier's update capability. |
| 9 | Fail-closed on shipment service outage | RestClient Ingress | **PASS**: Throws `ShipmentAssignmentUnavailableException`; aborts update cleanly. |
| 10| Dispatcher override authorization | REST Ingress | **PASS**: `ADMIN` role permitted to scan/update any active shipment. |
| 11| Customer role rejected from tracking updates | REST & STOMP | **PASS**: 403 Forbidden; 0 database writes; 0 WebSocket broadcasts. |
| 12| Public real-time subscriber privacy | STOMP Topic | **PASS**: Broadcast payload contains zero customer PII. |
| 13| Gateway public tracking route routing | Gateway `:8080` | **PASS**: GET `/api/tracking/public/**` allowed without JWT. |
| 14| Frontend session rehydration & token handling | LocalStorage API | **PASS**: Restores session and attaches Bearer token properly. |

---

## 8. Summary of Code Changes in Phase 6C

1. [`JwtGatewayFilterFactory.java`](file:///C:/Users/ayith/Downloads/BACKEND/api-gateway/src/main/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactory.java):
   - Added blocking logic for any paths containing `/internal/`, returning immediate 404 Not Found.
   - Added removal of incoming `X-Internal-Secret` headers from client requests.
   - Updated public tracking endpoint detection to handle both raw `/api/tracking/` and stripped `/tracking/` prefixes.
2. [`JwtGatewayFilterFactoryTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/api-gateway/src/test/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactoryTest.java):
   - Added unit tests for internal endpoint blocking, secret header stripping, and public tracking route allowance.
3. [`InternalAuthInterceptor.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/security/InternalAuthInterceptor.java):
   - Created handler interceptor requiring valid `X-Internal-Secret` header on `/shipments/internal/**`.
4. [`WebMvcConfig.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/config/WebMvcConfig.java):
   - Registered `InternalAuthInterceptor` for `/shipments/internal/**`.
5. [`HttpShipmentAssignmentValidator.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/client/HttpShipmentAssignmentValidator.java):
   - Added `X-Internal-Secret` header to outbound RestClient queries.
6. [`ShipmentTrackingAuthorizationIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/ShipmentTrackingAuthorizationIntegrationTest.java):
   - Added integration tests for dynamic assignment changes and fail-closed behavior during downstream service outages.

---

## 9. Conclusion & Next Steps

All functional, architectural, and security objectives of Phase 6C have been completed:
- The internal assignment mechanism has been locked down both externally (via API Gateway) and internally (via inter-service secret validation).
- Dynamic courier rechecks, terminal state protections, and fail-closed behaviors have been verified with 100% test pass rates.
- The PostgreSQL diagnostic blocker has been transparently documented with exact steps for deployment without compromising environment security.
- All 103 automated tests across the Spring Boot backend and React frontend pass cleanly.

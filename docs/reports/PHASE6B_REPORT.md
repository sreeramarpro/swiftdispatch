# SwiftDispatch — Phase 6B: Shipment Assignment & Tracking Authorization Report

**Date:** October 21, 2026  
**Status:** Complete, Live-Verified, and Audited  
**Stack:** Spring Boot 4.1.1 / Spring Cloud Gateway / STOMP WebSocket / React 19 / Vite / Leaflet / @stomp/stompjs  
**Product Branding:** SwiftDispatch  

---

## 1. Executive Summary

Phase 6B resolves the primary security and integrity vulnerability identified during the Phase 6A.1 audit: **any authenticated courier could previously submit location telemetry updates for any arbitrary tracking number**.

In Phase 6B, we implemented an explicit, persistent courier assignment system and enforced strict authorization across all telemetry ingress channels:
1. **Shipment-to-Courier Assignment System of Record (`shipment-service`):**
   - Added persistent fields `assignedCourierId` (Long), `assignedCourierName` (String), and `assignedAt` (LocalDateTime) to the `Shipment` entity and DTOs.
   - Enforced strict RBAC: only users with the `ADMIN` (dispatcher) role can create, update, or clear courier assignments (`PATCH /api/shipments/{id}/assign` and `PATCH /api/shipments/by-tracking/{trackingNumber}/assign`). Customers and Couriers are rejected with HTTP 403 Forbidden.
   - Guarded terminal states: assignments cannot be made to shipments in `Delivered` or `Cancelled` states (HTTP 400 Bad Request).
   - Filtered courier queries: `GET /api/shipments` for a `COURIER` returns exclusively shipments assigned to that courier (`assignedCourierId == caller.userId`).
   - Exposed a secure, internal, privacy-preserving assignment verification endpoint (`GET /shipments/internal/assignment/{trackingNumber}`).
2. **Strict Telemetry Ingress Authorization (`tracking-service`):**
   - Implemented `ShipmentAssignmentValidator` and `HttpShipmentAssignmentValidator` to verify assignment and status before any GPS telemetry update is processed.
   - Telemetry authorization enforced identically at both ingresses: REST (`POST /api/tracking/update`) and STOMP WebSocket (`/app/tracking/update`).
   - Identity is derived strictly from verified JWT claims (`userId`), making client payload tampering ineffective.
   - Validation rules enforced:
     - Non-existent shipment &rarr; HTTP 404 Not Found (`ShipmentNotFoundException`).
     - Terminal status (`Delivered` or `Cancelled`) &rarr; HTTP 400 Bad Request (`InvalidStatusTransitionException`).
     - Unassigned shipment (courier update) &rarr; HTTP 403 Forbidden (`AccessDeniedException`).
     - Mismatched courier &rarr; HTTP 403 Forbidden (`AccessDeniedException`).
     - Customer role update &rarr; HTTP 403 Forbidden.
     - Unauthenticated update &rarr; HTTP 401 Unauthorized.
     - Dispatcher override (`ADMIN` role) &rarr; Allowed for any active shipment (even if unassigned or assigned to someone else).
   - Invariant guarantee: on any authorization or validation failure, **0 database records are written** and **0 messages are broadcasted to the WebSocket topic**.
   - Privacy guarantee preserved: broadcasted telemetry payloads (`PublicTrackingEventMessage`) contain strictly coordinates, timestamp, status, and location name—with zero customer PII.
3. **Frontend Integration:**
   - Updated TypeScript API types and `shipmentApi` with `assignCourier` and `assignCourierByTrackingNumber`.
   - Built a comprehensive **Courier Assignment & Dispatch Console** in `Admin.tsx` allowing dispatchers to view all shipments, filter by status (All, Active, Unassigned, Assigned), select couriers, assign active shipments, and clear assignments with real-time feedback.
   - Displayed assigned courier badges in `Shipments.tsx`.
4. **Test & Verification Coverage:**
   - Expanded test suites across all 6 backend microservices to **85 passing tests (100% pass rate)**.
   - Frontend tests: **12 / 12 passing tests** and clean production Vite bundle build (`tsc -b && vite build`).

---

## 2. Architecture & Authorization Flow

```
                                      [API GATEWAY :8080]
                                               |
             +---------------------------------+---------------------------------+
             |                                                                   |
   REST: /api/shipments/**                                            REST: /api/tracking/**
   (Jwt Filter enforced)                                              WS:   /ws/tracking/**
             |                                                                   |
             v                                                                   v
   [SHIPMENT-SERVICE :8082]                                            [TRACKING-SERVICE :8083]
   - Source of truth for Shipments                                     - Ingests Telemetry (REST/STOMP)
   - assignedCourierId, assignedAt                                     - Validates JWT Identity (userId)
   - Admin RBAC for assignments                                        - Enforces Coordinates (-90..90, -180..180)
             ^                                                                   |
             |                                                                   |
             +-------- GET /shipments/internal/assignment/{trackingNumber} <----+
                                 (ShipmentAssignmentValidator)
                                               |
                        +----------------------+----------------------+
                        |                                             |
                  VALID ASSIGNMENT                               INVALID ASSIGNMENT
                        |                                             |
            - Persist to PostgreSQL                       - 0 DB writes
            - Broadcast to STOMP                          - 0 WS topic broadcasts
              /topic/tracking/{trackingNumber}            - Return 400 / 403 / 404
```

---

## 3. Security Scenario Verification Matrix

All 14 security and authorization scenarios have been implemented and verified via automated integration test suites:

| # | Scenario Description | Tested Endpoint / Ingress | Caller Role / Context | Expected Result | Verified Result |
|---|---|---|---|---|---|
| **1** | Assigned courier posts valid GPS checkpoint | REST `POST /api/tracking/update` | `COURIER` (assigned) | `201 Created`, DB persisted, STOMP broadcast | **PASS** |
| **2** | Assigned courier posts valid GPS checkpoint | STOMP `/app/tracking/update` | `COURIER` (assigned) | DB persisted, STOMP broadcast | **PASS** |
| **3** | Courier attempts update on shipment assigned to Courier B | REST & STOMP `/app/tracking/update` | `COURIER` (mismatched) | `403 Forbidden`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **4** | Courier attempts update on unassigned active shipment | REST & STOMP `/app/tracking/update` | `COURIER` (unassigned) | `403 Forbidden`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **5** | Courier attempts update on terminal `Delivered` shipment | REST `POST /api/tracking/update` | `COURIER` (assigned) | `400 Bad Request`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **6** | Courier attempts update on terminal `Cancelled` shipment | REST `POST /api/tracking/update` | `COURIER` (assigned) | `400 Bad Request`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **7** | Courier attempts update on non-existent tracking number | REST `POST /api/tracking/update` | `COURIER` | `404 Not Found`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **8** | Dispatcher overrides tracking for assigned shipment | REST `POST /api/tracking/update` | `ADMIN` | `201 Created`, DB persisted, STOMP broadcast | **PASS** |
| **9** | Dispatcher intake scan on unassigned active shipment | REST `POST /api/tracking/update` | `ADMIN` | `201 Created`, DB persisted, STOMP broadcast | **PASS** |
| **10**| Dispatcher attempts update on terminal `Delivered` shipment| REST `POST /api/tracking/update` | `ADMIN` | `400 Bad Request`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **11**| Dispatcher attempts update on non-existent shipment | REST `POST /api/tracking/update` | `ADMIN` | `404 Not Found`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **12**| Customer role attempts tracking update | REST & STOMP `/app/tracking/update` | `CUSTOMER` | `403 Forbidden`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **13**| Unauthenticated caller attempts tracking update | REST `POST /api/tracking/update` | Anonymous | `401 Unauthorized`, 0 DB writes, 0 WS broadcasts | **PASS** |
| **14**| Privacy audit: Telemetry broadcast payload inspection | STOMP `/topic/tracking/{trackingNumber}` | Subscriber | Zero customer PII (no names, phones, private addresses)| **PASS** |

---

## 4. Implementation Details by Service

### 4.1 `shipment-service`
- **Entity & DTOs:**
  - [`Shipment.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/entity/Shipment.java): added `assignedCourierId`, `assignedCourierName`, `assignedAt`.
  - [`AssignCourierRequest.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/dto/AssignCourierRequest.java): request payload for courier assignment and unassignment.
  - [`ShipmentAssignmentResponse.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/dto/ShipmentAssignmentResponse.java): inter-service verification response DTO.
  - [`ShipmentResponse.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/dto/ShipmentResponse.java): mapped assignment fields into public responses.
  - [`ShipmentRepository.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/repository/ShipmentRepository.java): added `findByAssignedCourierIdOrderByCreatedAtDesc`.
- **Business Logic & Interceptors:**
  - [`ShipmentService.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/service/ShipmentService.java):
    - `assignCourier(Long id, AssignCourierRequest, AuthenticatedUser)`: Admin RBAC, terminal state rejection, persistent timestamping.
    - `assignCourierByTrackingNumber(...)`: tracking number assignment lookup.
    - `getAssignmentByTrackingNumber(String trackingNumber)`: internal lookup returning eligibility flag.
    - `getShipments(AuthenticatedUser)`: courier query filter returns only shipments assigned to the courier.
    - `validateOwnershipOrAdmin(...)`: assigned couriers authorized to view their assigned shipment details.
  - [`ShipmentController.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/controller/ShipmentController.java): exposed `PATCH /{id}/assign`, `PATCH /by-tracking/{trackingNumber}/assign`, and `GET /internal/assignment/{trackingNumber}`.
  - [`WebMvcConfig.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swiftdispatch/shipment/config/WebMvcConfig.java): excluded `/shipments/internal/**` from `JwtAuthInterceptor` for inter-service communication.
- **Tests (17 / 17 passing):**
  - [`ShipmentControllerTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/test/java/com/swiftdispatch/shipment/controller/ShipmentControllerTest.java): verified HTTP status codes, Admin assignment, customer/courier 403 rejection, and unauthenticated internal endpoint access.
  - [`ShipmentServiceIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/shipment-service/src/test/java/com/swiftdispatch/shipment/service/ShipmentServiceIntegrationTest.java): verified assignment persistence, unassignment, terminal lock, courier query filtering, and inter-service retrieval.

### 4.2 `tracking-service`
- **Client & Integration:**
  - [`ShipmentAssignment.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/client/ShipmentAssignment.java): assignment record.
  - [`ShipmentAssignmentValidator.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/client/ShipmentAssignmentValidator.java): verification interface.
  - [`HttpShipmentAssignmentValidator.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/client/HttpShipmentAssignmentValidator.java): Spring `RestClient` client calling `/shipments/internal/assignment/{trackingNumber}`.
- **Exceptions & Handlers:**
  - [`ShipmentNotFoundException.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/exception/ShipmentNotFoundException.java): mapped to HTTP 404 Not Found in `GlobalExceptionHandler`.
  - [`InvalidStatusTransitionException.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/exception/InvalidStatusTransitionException.java): mapped to HTTP 400 Bad Request in `GlobalExceptionHandler`.
- **Service & Ingress:**
  - [`TrackingService.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swiftdispatch/tracking/service/TrackingService.java): enforces assignment checks, courier ID matching, terminal status locks, and admin overrides prior to DB save and WebSocket broadcast.
- **Tests (35 / 35 passing):**
  - [`ShipmentTrackingAuthorizationIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/ShipmentTrackingAuthorizationIntegrationTest.java): dedicated 14-scenario integration test suite.
  - [`TrackingControllerTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/controller/TrackingControllerTest.java): 5 tests.
  - [`TrackingServiceIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/TrackingServiceIntegrationTest.java): 2 tests.
  - [`WebSocketTrackingIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/WebSocketTrackingIntegrationTest.java): 5 tests.
  - [`LiveWebSocketEventFlowIntegrationTest.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/service/LiveWebSocketEventFlowIntegrationTest.java): 4 live TCP tests.
  - [`TrackingServiceApplicationTests.java`](file:///C:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swiftdispatch/tracking/TrackingServiceApplicationTests.java): 1 test.

### 4.3 Frontend (`frontend`)
- [`types/api.ts`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/types/api.ts): added assignment fields to `ShipmentResponse` and created `AssignCourierRequest`.
- [`lib/shipmentApi.ts`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/lib/shipmentApi.ts): added `assignCourier` and `assignCourierByTrackingNumber`.
- [`pages/Admin.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Admin.tsx): built Dispatcher Courier Assignment management console with real-time feedback, status filtering, and terminal state locks.
- [`pages/Shipments.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Shipments.tsx): added courier badge display.
- **Verification:** 12 / 12 tests passed; Vite production build completed with exit code 0.

---

## 5. Comprehensive Regression Test Summary

| Microservice / App | Command Executed | Exit Code | Tests Run | Result | Notes |
|---|---|---|---|---|---|
| **`eureka-server`** | `cd eureka-server; .\mvnw.cmd test` | `0` | 1 | **BUILD SUCCESS** | Context loads & Eureka server bootstrap |
| **`api-gateway`** | `cd api-gateway; .\mvnw.cmd test` | `0` | 12 | **BUILD SUCCESS** | JWT gateway filter & WebSocket route mapping |
| **`auth-service`** | `cd auth-service; .\mvnw.cmd test` | `0` | 11 | **BUILD SUCCESS** | Registration, login, JWT issuance, H2 DB |
| **`shipment-service`**| `cd shipment-service; .\mvnw.cmd test` | `0` | 17 | **BUILD SUCCESS** | Assignment RBAC, terminal checks, courier filtering |
| **`tracking-service`**| `cd tracking-service; .\mvnw.cmd test` | `0` | 35 | **BUILD SUCCESS** | Live TCP WebSocket, STOMP & REST assignment auth |
| **`notification-service`**| `cd notification-service; .\mvnw.cmd test` | `0` | 9 | **BUILD SUCCESS** | User isolation, mark-as-read, title mapping |
| **`frontend` (tests)**| `npm test -- --run` | `0` | 12 | **PASS (100%)** | API client contracts, token formatting, WebSocket utils |
| **`frontend` (build)**| `npm run build` | `0` | — | **SUCCESS** | `tsc -b && vite build` clean bundle generation |
| **TOTAL** | | | **97 Tests** | **100% Passing** | Zero regressions across whole system |

---

## 6. Commitments & Scope Review

1. **No Out-of-Scope Infrastructure:** Phase 6B was achieved cleanly using Spring REST and STOMP message brokering without introducing Kafka, RabbitMQ, Redis, or synthetic GPS runners.
2. **Identity Derivation:** All courier checks derive strictly from cryptographically verified token claims (`userId`), completely ignoring client-supplied payloads.
3. **Privacy Invariant:** Verified that public telemetry events contain zero customer PII.
4. **Branding Integrity:** Sole product name remains **SwiftDispatch**.

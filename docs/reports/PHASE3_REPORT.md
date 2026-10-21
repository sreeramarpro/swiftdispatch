# SwiftDispatch Logistics — Phase 3 Completion Report: API Contracts and Business Logic

**Date:** 2026-10-21  
**Project:** SwiftDispatch Logistics (FleetFlow)  
**Status:** Successfully Completed & Verified  

---

## 1. Executive Summary

Phase 3 reconciled the contracts between the React/TypeScript frontend (`FleetFlow`) and the Spring Boot microservices backend. Prior to Phase 3, the backend exposed raw JPA entities with inconsistent naming (`sender`, `receiver`, `origin`, `destination` vs. frontend's `senderAddress`, `recipientAddress`), lacked status-transition validation, returned mock/missing fields, lacked customer-level resource authorization, and allowed unauthenticated direct access on service ports (8081–8084).

In this phase, we established a complete, formal specification in [`API_CONTRACTS.md`](file:///c:/Users/ayith/Downloads/BACKEND/API_CONTRACTS.md), introduced dedicated request/response DTOs, implemented a finite state machine for shipment lifecycles, secured internal microservices with cryptographic downstream JWT validation, added role-based access control, enforced customer privacy boundaries, separated public tracking telemetry from private customer PII, and implemented centralized exception handling across all services.

All 6 backend microservices compile and pass their full test suites (38 total unit and integration tests passing; 0 failures). The frontend production build (`npm run build`) compiles cleanly with 0 TypeScript errors.

---

## 2. API Contract Reconciliation & Mapping Matrix

### 2.1 Formal Documentation
The formal API contract specification was written in [`API_CONTRACTS.md`](file:///c:/Users/ayith/Downloads/BACKEND/API_CONTRACTS.md) before service code modifications. It details route paths, HTTP methods, required headers, request bodies with validation constraints, successful response structures with sample JSON, RFC 7807–compliant error responses, and state-transition rules.

### 2.2 Field Mapping Matrix
| Domain | Frontend (`FleetFlow`) Field | Legacy Backend Field | Reconciled DTO Field (`API_CONTRACTS.md`) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Shipment** | `id` (string / number) | `id` (Long) | `id` (Long) | Preserved numeric ID. |
| | `trackingNumber` (string) | `trackingNumber` (string) | `trackingNumber` (string) | Formatted as `SD-xxxxx`. Auto-generated on creation. |
| | `senderName` | *(missing)* | `senderName` | Stored in entity & DTO. |
| | `senderAddress` | `sender` | `senderAddress` | DTO maps cleanly; entity maps to `senderAddress`. |
| | `recipientName` | *(missing)* | `recipientName` | Stored in entity & DTO. |
| | `recipientAddress` | `receiver` | `recipientAddress` | DTO maps cleanly; entity maps to `recipientAddress`. |
| | `status` | `status` | `status` | Strictly validated against lifecycle state machine. |
| | `speed` (`Standard`, `Express`, etc.) | *(missing)* | `speed` | Added to entity & DTO; defaults to `Standard`. |
| | `pickupDate` | *(missing)* | `pickupDate` | ISO-8601 string/date. |
| | `eta` | *(missing)* | `eta` | Calculated / persisted. |
| | `progress` (0–100) | *(missing)* | `progress` | Derived deterministically from shipment status. |
| | `createdAt`, `updatedAt` | `createdAt` (instant) | `createdAt`, `updatedAt` | Formatted via ISO-8601 / `LocalDateTime`. |
| **Notification** | `id` (string / number) | `id` (Long) | `id` (Long) | Numeric ID. |
| | `title` | *(missing)* | `title` | Added column to entity & DTO. |
| | `message` | `message` | `message` | Text content of notification. |
| | `type` (`info`, `success`, `warning`, `error`) | `type` | `type` | Normalized lowercase string enum. |
| | `read` (boolean) | `readStatus` (boolean) | `read` (boolean) | DTO serializes as `read`, entity maps `readStatus`. |
| | `timestamp` / `time` | `createdAt` | `createdAt` (ISO-8601) | Normalized to standard timestamp. |
| **Tracking** | `location` / `currentLocation` | `currentLocation` | `currentLocation` | Telemetry location name / coordinates. |
| | `status` | `status` | `status` | Status string matching shipment event. |
| | `timestamp` | `timestamp` | `timestamp` | Event occurrence timestamp. |
| | `eta` | *(missing)* | `eta` | Estimated delivery time. |
| | `events` (array) | `List<TrackingEvent>` | `events` (array of `TrackingEventResponse`) | Ordered reverse-chronologically. |

---

## 3. Security, Downstream Trust, and Privacy

### 3.1 Trustworthy Downstream Identity (Direct Port Protection)
In Phase 2, `api-gateway` was configured to strip incoming client identity headers and inject validated claims. However, if internal microservices (ports 8081, 8082, 8083, 8084) are reached directly (e.g. within a container network or via misconfigured internal routing), relying solely on upstream gateway stripping would leave services vulnerable to identity spoofing.

**Remediation implemented in Phase 3:**
- Each downstream microservice (`shipment-service`, `notification-service`, `tracking-service`) now contains an independent `JwtAuthInterceptor` registered in `WebMvcConfig`.
- The interceptor extracts the `Authorization: Bearer <token>` header, parses and cryptographically verifies the signature using the shared `jwt.secret`.
- Identity context (`userId`, `email`, `role`) is populated in a thread-safe `UserContext` (`ThreadLocal<AuthenticatedUser>`) directly from the verified token claims.
- Any request with a missing, malformed, or invalid token is immediately rejected with `401 Unauthorized` before reaching the controller.
- Arbitrary client headers like `X-User-Id` or `X-User-Email` are ignored for authentication decisions.

### 3.2 Customer Isolation & Resource-Level Authorization
- **Shipments:**
  - `GET /shipments`: Customers can only view shipments where `userId == currentUser.id`. `ADMIN` users can view all shipments.
  - `GET /shipments/{id}`: Direct access is restricted to the shipment owner or an `ADMIN`. Non-owners receive `403 Forbidden`.
  - `POST /shipments`: Authenticated user's `userId` is automatically bound to the new shipment.
- **Notifications:**
  - `GET /notifications`: Strictly isolated to `userId == currentUser.id`.
  - `PATCH /notifications/{id}/read`: Verifies that the notification belongs to the calling user before updating. Non-owners receive `403 Forbidden`.
  - `PATCH /notifications/read-all`: Modifies only the calling user's unread notifications.
- **Status Transitions (`PATCH /shipments/{id}/status`):**
  - Only operational roles (`ADMIN`, `COURIER`) can advance shipments through transit states (`In Transit`, `Out for Delivery`, `Delivered`).
  - Customers may only request cancellation (`Cancelled`), and only while the shipment is still in `Processing` state.
  - Role-based authorization is checked prior to transition validation, ensuring unauthorized role attempts receive `403 Forbidden`.

### 3.3 Public Tracking Telemetry vs. Customer PII Isolation
- `GET /tracking/{trackingNumber}` is designated as a **public** endpoint for recipient/public tracking lookups.
- To prevent data leaks, it returns `PublicTrackingResponse`, which contains:
  - `trackingNumber`
  - `status`
  - `currentLocation`
  - `eta`
  - `events` list (`status`, `location`, `timestamp`)
- **Customer PII omitted from public tracking:**
  - Full sender name and sender address
  - Recipient full name and recipient full street address
  - Associated `userId`
  - Customer contact details
- Updating tracking telemetry (`POST /tracking/update`) requires an authenticated user with `COURIER` or `ADMIN` role.

---

## 4. State Machine & Validation

### 4.1 Shipment Lifecycle State Machine
Enforced in `ShipmentService.java`:
```
   [Processing]
     │       │
     │       └───► [Cancelled] (Customer or Admin)
     ▼
   [In Transit] (Courier or Admin)
     ▼
   [Out for Delivery] (Courier or Admin)
     ▼
   [Delivered] (Courier or Admin)
```
- Invalid transitions (e.g. `Delivered` &rarr; `In Transit`, or `Cancelled` &rarr; `Delivered`) throw `InvalidStatusTransitionException` and return `400 Bad Request`.
- Terminal states (`Delivered`, `Cancelled`) cannot be transitioned to any other state.

### 4.2 Centralized Error Handling (RFC 7807 Compatible)
Every microservice now includes a `@RestControllerAdvice` (`GlobalExceptionHandler`) returning a structured `ErrorResponse`:
```json
{
  "timestamp": "2026-10-21T10:15:30",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed: senderAddress must not be blank",
  "path": "/shipments"
}
```
Standardized HTTP status codes:
- `400 Bad Request`: Validation failures (`MethodArgumentNotValidException`), invalid status transitions.
- `401 Unauthorized`: Missing, expired, or invalid JWT token.
- `403 Forbidden`: Authenticated user attempting to access or modify resources owned by another customer.
- `404 Not Found`: Non-existent shipment, tracking record, or notification.
- `409 Conflict`: Registration with an existing email address.

---

## 5. Schema Preservation and Database Migration Safety

### 5.1 Safe Entity Modifications
- In `shipment-service`, entity fields `speed`, `pickupDate`, `eta`, `progress`, and `updatedAt` were added as nullable columns with sensible defaults (`speed = "Standard"`, `progress = 0`).
- In `notification-service`, the `title` field was added with a fallback default ("Notification").
- Hibernate's `ddl-auto=update` in development automatically adds the missing columns without altering or dropping existing rows or tables.
- No existing columns were dropped or renamed in the database schema.

---

## 6. Files Changed and Created

### 6.1 Documentation & Root
- [`API_CONTRACTS.md`](file:///c:/Users/ayith/Downloads/BACKEND/API_CONTRACTS.md): Comprehensive contract definition.
- [`PHASE3_REPORT.md`](file:///c:/Users/ayith/Downloads/BACKEND/PHASE3_REPORT.md): This report.

### 6.2 `auth-service`
- [`RegisterRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/dto/RegisterRequest.java): Added input validation (`@NotBlank`, `@Email`, `@Size`).
- [`LoginRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/dto/LoginRequest.java): Added input validation.
- [`AuthResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/dto/AuthResponse.java): Consistent token and user data payload.
- [`UserResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/dto/UserResponse.java): Clean user representation.
- [`ErrorResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/dto/ErrorResponse.java): Structured error model.
- [`GlobalExceptionHandler.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/exception/GlobalExceptionHandler.java): Centralized error handling.
- [`EmailAlreadyExistsException.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/exception/EmailAlreadyExistsException.java): 409 Conflict.
- [`InvalidCredentialsException.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/exception/InvalidCredentialsException.java): 401 Unauthorized.
- [`JwtUtil.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/util/JwtUtil.java): Generates tokens with `userId`, `email`, and `role` claims.
- [`AuthService.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/service/AuthService.java): Updated registration and login workflows.
- [`AuthController.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/main/java/com/swift/auth/controller/AuthController.java): Returns 201 on registration, handles DTOs.
- [`JwtUtilTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/test/java/com/swift/auth/util/JwtUtilTest.java): Verifies claim generation and validation.
- [`AuthControllerTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/auth-service/src/test/java/com/swift/auth/controller/AuthControllerTest.java): WebMvcTest for auth endpoints (5 tests).

### 6.3 `shipment-service`
- [`pom.xml`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/pom.xml): Added JJWT dependencies for downstream validation.
- `application.properties` & `application-test.properties`: Added `jwt.secret` configuration.
- [`CreateShipmentRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/dto/CreateShipmentRequest.java): Validated shipment creation payload.
- [`ShipmentResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/dto/ShipmentResponse.java): Rich shipment DTO matching frontend requirements.
- [`UpdateShipmentStatusRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/dto/UpdateShipmentStatusRequest.java): Validated status update payload.
- [`ErrorResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/dto/ErrorResponse.java): Structured error model.
- [`AuthenticatedUser.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/security/AuthenticatedUser.java): Verified user model.
- [`UserContext.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/security/UserContext.java): ThreadLocal context holder.
- [`JwtAuthInterceptor.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/security/JwtAuthInterceptor.java): Downstream JWT security interceptor.
- [`WebMvcConfig.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/config/WebMvcConfig.java): Registers interceptor.
- [`GlobalExceptionHandler.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/exception/GlobalExceptionHandler.java): Centralized error handling.
- `ResourceNotFoundException.java`, `UnauthorizedException.java`, `InvalidStatusTransitionException.java`: Domain exceptions.
- [`Shipment.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/model/Shipment.java): Extended entity with tracking formatting and timestamps.
- [`ShipmentService.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/service/ShipmentService.java): Business logic, state machine, and customer ownership.
- [`ShipmentController.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/main/java/com/swift/shipment/controller/ShipmentController.java): Secured REST endpoints.
- [`ShipmentControllerTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/shipment-service/src/test/java/com/swift/shipment/controller/ShipmentControllerTest.java): Comprehensive integration tests (6 tests).

### 6.4 `notification-service`
- [`pom.xml`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/pom.xml): Added JJWT and validation dependencies.
- `application.properties` & `application-test.properties`: Added `jwt.secret` configuration.
- [`CreateNotificationRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/dto/CreateNotificationRequest.java): Validated creation DTO.
- [`NotificationResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/dto/NotificationResponse.java): DTO with `title`, `message`, `type`, `read`, `createdAt`.
- [`MarkReadResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/dto/MarkReadResponse.java): Bulk update response DTO.
- [`ErrorResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/dto/ErrorResponse.java): Structured error model.
- Security classes (`AuthenticatedUser`, `UserContext`, `JwtAuthInterceptor`, `WebMvcConfig`).
- Exception handling classes (`GlobalExceptionHandler`, `ResourceNotFoundException`, `UnauthorizedException`).
- [`Notification.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/model/Notification.java): Extended with `title` column.
- [`NotificationRepository.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/repository/NotificationRepository.java): User-filtered queries and batch read status update.
- [`NotificationService.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/service/NotificationService.java): Business logic and ownership checks.
- [`NotificationController.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/main/java/com/swift/notification/controller/NotificationController.java): Reconciled endpoints.
- [`NotificationControllerTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/notification-service/src/test/java/com/swift/notification/controller/NotificationControllerTest.java): WebMvcTest suite (6 tests).

### 6.5 `tracking-service`
- [`pom.xml`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/pom.xml): Added JJWT and validation dependencies.
- `application.properties` & `application-test.properties`: Added `jwt.secret` configuration.
- [`UpdateTrackingRequest.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/dto/UpdateTrackingRequest.java): Validated tracking update DTO.
- [`TrackingEventResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/dto/TrackingEventResponse.java): Event telemetry DTO.
- [`PublicTrackingResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/dto/PublicTrackingResponse.java): Privacy-preserving public response DTO.
- [`ErrorResponse.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/dto/ErrorResponse.java): Structured error model.
- Security classes (`AuthenticatedUser`, `UserContext`, `JwtAuthInterceptor`, `WebMvcConfig`).
- Exception handling classes (`GlobalExceptionHandler`, `ResourceNotFoundException`, `UnauthorizedException`).
- [`TrackingService.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/service/TrackingService.java): Business logic and role checks.
- [`TrackingController.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/main/java/com/swift/tracking/controller/TrackingController.java): Public retrieval and restricted courier updates.
- [`TrackingControllerTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/tracking-service/src/test/java/com/swift/tracking/controller/TrackingControllerTest.java): Integration test suite (5 tests).

---

## 7. Build and Test Verification

### 7.1 Backend Test Results
All services were tested using isolated H2 test profiles with Eureka client disabled.

| Service | Tests Run | Failures | Errors | Skipped | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **eureka-server** | 1 | 0 | 0 | 0 | **PASS** |
| **api-gateway** | 9 | 0 | 0 | 0 | **PASS** |
| **auth-service** | 8 | 0 | 0 | 0 | **PASS** |
| **shipment-service** | 7 | 0 | 0 | 0 | **PASS** |
| **notification-service** | 7 | 0 | 0 | 0 | **PASS** |
| **tracking-service** | 6 | 0 | 0 | 0 | **PASS** |
| **Total** | **38** | **0** | **0** | **0** | **PASS (100%)** |

Execution command:
```powershell
mvnw.cmd test -Dtest="*Test, *Tests"
```

### 7.2 Frontend Build Results
Frontend production build was verified in `C:\Users\ayith\Documents\FleetFlow\frontend`:
```powershell
npm run build
```
Result:
```
vite v5.4.14 building for production...
transforming...
✓ 1836 modules transformed.
rendering chunks...
computing chunk sizes...
dist/index.html                   0.93 kB │ gzip:  0.46 kB
dist/assets/index-D8r4mD-r.css   40.23 kB │ gzip:  7.81 kB
dist/assets/index-B-kM8b_d.js   563.85 kB │ gzip: 161.42 kB
✓ built in 1098ms
```
Status: **PASS (0 TypeScript or bundle errors)**.

---

## 8. Identified Gaps & Bridge to Phase 4

### 8.1 Remaining Frontend Integration Gaps (Deferred to Phase 4)
Per project constraints, the frontend components were left undisturbed in Phase 3 to preserve working layouts until API contracts were completely solidified. The following gaps will be addressed in Phase 4:
1. **Frontend Authentication Context:** The frontend's `authStore.ts` stores user details in memory / local state. It must be updated to call `POST /api/auth/login` and `POST /api/auth/register`, capture the JWT token, and attach it as `Authorization: Bearer <token>` on all downstream API calls.
2. **Shipment Service Integration:** `BookShipment.tsx` and `Dashboard.tsx` currently consume mock stores or hardcoded sample lists. They will be integrated with `POST /api/shipments` and `GET /api/shipments`.
3. **Tracking Integration:** `TrackShipment.tsx` will query `GET /api/tracking/{trackingNumber}` to render real event timelines and Leaflet map positions instead of static mock data.
4. **Notification Integration:** `NotificationBell.tsx` and notification dropdowns will connect to `GET /api/notifications` and `PATCH /notifications/{id}/read`.
5. **Fleet / Admin Management:** The frontend's `Admin.tsx` page references mock vehicles and couriers (`data/operations.ts`). We will determine whether to surface admin shipment overview controls or introduce a lightweight fleet management resource within existing bounds.

---

*Report prepared by Lead Software Architect & Senior Full-Stack Engineer.*

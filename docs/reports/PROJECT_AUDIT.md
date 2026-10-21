# SwiftDispatch Logistics — Project Onboarding & Architecture Audit Report

**Date of Audit:** October 2026  
**Auditor:** Lead Software Architect & Senior Full-Stack Engineer  
**Workspace Root:** `C:\Users\ayith\Downloads\BACKEND`  
**Frontend Application Root:** `C:\Users\ayith\Documents\FleetFlow\frontend`  
**Current System State:** Early Prototype / Fragmented Microservices + Detached Mock Frontend  

---

## 1. Executive Summary

An exhaustive audit of the **SwiftDispatch Logistics** platform (also referred to and branded in the UI as **FleetFlow**) was conducted across all backend microservices, configuration files, test suites, database configurations, and the existing frontend application.

### Key Audit Findings
1. **Frontend-Backend Decoupling:** The frontend application is currently **100% disconnected** from the backend. Every frontend page relies entirely on in-memory mock data arrays (`shipmentStore.ts`, `notificationStore.ts`, `data/*.ts`) and simulated delays (`setTimeout`). There are **zero** network requests (`fetch` or `axios`) hitting the API Gateway.
2. **Frontend Build Broken:** The frontend TypeScript build fails (`npm run build` fails with `TS2339` in `BookShipment.tsx`) because an asynchronous store method is invoked without `await`, attempting to access properties directly on a `Promise<Shipment>`.
3. **Workspace Fragmentation:** The active IDE workspace is set to `C:\Users\ayith\Downloads\BACKEND`, which contains the 6 Spring Boot microservices. The frontend application exists at `C:\Users\ayith\Documents\FleetFlow\frontend`.
4. **Backend Compilation & Tests:** All 6 backend microservices compile (`mvnw.cmd test-compile`). However, `auth-service` and `shipment-service` (and similarly `tracking-service` and `notification-service`) **fail their test suites** (`mvnw.cmd test`) with fatal PostgreSQL authentication errors because the tests attempt to connect to a live PostgreSQL database using hardcoded credentials rather than an isolated test configuration or in-memory database.
5. **API Gateway & Service Discovery Misalignment:** Although Eureka Server is present and microservices register with it, `api-gateway` routes are hardcoded to direct `http://localhost:808x` URLs instead of utilizing Eureka service discovery (`lb://<service-name>`). Furthermore, Gateway has duplicate CORS configurations (both a `CorsWebFilter` bean and `spring.cloud.gateway.server.webflux.globalcors` properties).
6. **Hardcoded Secrets:** Database passwords and JWT secret keys are hardcoded in `application.properties` across all services with zero environment variable substitution.
7. **Missing Core Domains:** The backend completely lacks support for Courier and Fleet management (required by `Admin.tsx`), live route telemetry calculation (required by Leaflet on `TrackShipment.tsx`), shipment status update lifecycles, and inter-service communication (no messaging or REST/Feign communication between shipment, tracking, and notification).

---

## 2. Current Architecture & Directory Structure

### 2.1 System Topology Diagram

```mermaid
flowchart TD
    subgraph Client ["Client Layer (C:\\Users\\ayith\\Documents\\FleetFlow\\frontend)"]
        UI["React 19 + Vite + Tailwind + Leaflet + Recharts\n(Port 5173 - Currently Mocked)"]
    end

    subgraph Gateway ["Edge & Discovery (C:\\Users\\ayith\\Downloads\\BACKEND)"]
        GW["API Gateway (Port 8080)\nSpring Cloud Gateway WebFlux\nJwtGatewayFilterFactory"]
        EUR["Eureka Discovery Server (Port 8761)\nNetflix Eureka Server"]
    end

    subgraph Services ["Core Microservices (Spring Boot 4.1.1 / Java 21)"]
        AUTH["auth-service (Port 8081)\nSpring Security + JJWT 0.12.6"]
        SHIP["shipment-service (Port 8082)\nSpring Data JPA"]
        TRACK["tracking-service (Port 8083)\nSpring Data JPA"]
        NOTIF["notification-service (Port 8084)\nSpring Data JPA"]
    end

    subgraph Data ["Databases (PostgreSQL 17 on Port 5432)"]
        DB_AUTH[("swift_auth")]
        DB_SHIP[("swift_shipment")]
        DB_TRACK[("swift_tracking")]
        DB_NOTIF[("swift_notification")]
    end

    UI -.->|"Should route to (currently mock)"| GW
    GW -->|"Hardcoded direct URL (not lb://)"| AUTH
    GW -->|"Hardcoded direct URL (not lb://)"| SHIP
    GW -->|"Hardcoded direct URL (not lb://)"| TRACK
    GW -->|"Hardcoded direct URL (not lb://)"| NOTIF

    AUTH -.->|"Registers with"| EUR
    SHIP -.->|"Registers with"| EUR
    TRACK -.->|"Registers with"| EUR
    NOTIF -.->|"Registers with"| EUR
    GW -.->|"Registers with"| EUR

    AUTH --> DB_AUTH
    SHIP --> DB_SHIP
    TRACK --> DB_TRACK
    NOTIF --> DB_NOTIF
```

---

### 2.2 Physical Directory Structure

The project currently resides across two distinct directories on the host machine:

```
C:\Users\ayith\
├── Downloads\BACKEND\                       <-- Active Workspace Root
│   ├── .metadata\                           (Eclipse/STS IDE metadata workspace)
│   ├── api-gateway\                         (Port 8080 - Spring Cloud Gateway)
│   │   ├── src\main\java\com\swiftdispatch\gateway\
│   │   │   ├── config\CorsConfig.java
│   │   │   ├── security\JwtGatewayFilterFactory.java
│   │   │   └── ApiGatewayApplication.java
│   │   ├── src\main\resources\application.properties
│   │   ├── src\test\java\com\swiftdispatch\gateway\ApiGatewayApplicationTests.java
│   │   ├── pom.xml
│   │   └── mvnw / mvnw.cmd
│   ├── auth-service\                        (Port 8081 - User authentication & JWT)
│   │   ├── src\main\java\com\swiftdispatch\auth\
│   │   │   ├── config\SecurityConfig.java
│   │   │   ├── controller\AuthController.java
│   │   │   ├── dto\LoginRequest.java
│   │   │   ├── entity\User.java
│   │   │   ├── repository\UserRepository.java
│   │   │   ├── security\JwtUtil.java
│   │   │   ├── service\AuthService.java
│   │   │   └── AuthServiceApplication.java
│   │   ├── src\main\resources\application.properties
│   │   ├── src\test\java\com\swiftdispatch\auth\AuthServiceApplicationTests.java
│   │   ├── postman\                         (Postman collection for login)
│   │   ├── pom.xml
│   │   └── mvnw / mvnw.cmd
│   ├── eureka-server\                       (Port 8761 - Eureka Service Registry)
│   │   ├── src\main\java\com\swiftdispatch\eureka\EurekaServerApplication.java
│   │   ├── src\main\resources\application.properties
│   │   ├── src\test\java\com\swiftdispatch\eureka\EurekaServerApplicationTests.java
│   │   ├── pom.xml
│   │   └── mvnw / mvnw.cmd
│   ├── notification-service\                (Port 8084 - Notification persistence)
│   │   ├── src\main\java\com\swiftdispatch\notification\
│   │   │   ├── controller\NotificationController.java
│   │   │   ├── entity\Notification.java
│   │   │   ├── repository\NotificationRepository.java
│   │   │   ├── service\NotificationService.java
│   │   │   └── NotificationServiceApplication.java
│   │   ├── src\main\resources\application.properties
│   │   ├── src\test\java\com\swiftdispatch\notification\NotificationServiceApplicationTests.java
│   │   ├── pom.xml
│   │   └── mvnw / mvnw.cmd
│   ├── shipment-service\                    (Port 8082 - Shipment creation & lookup)
│   │   ├── src\main\java\com\swiftdispatch\shipment\
│   │   │   ├── controller\ShipmentController.java
│   │   │   ├── entity\Shipment.java
│   │   │   ├── repository\ShipmentRepository.java
│   │   │   ├── service\ShipmentService.java
│   │   │   └── ShipmentServiceApplication.java
│   │   ├── src\main\resources\application.properties
│   │   ├── src\test\java\com\swiftdispatch\shipment\ShipmentServiceApplicationTests.java
│   │   ├── pom.xml
│   │   └── mvnw / mvnw.cmd
│   └── tracking-service\                    (Port 8083 - Telemetry & location updates)
│       ├── src\main\java\com\swiftdispatch\tracking\
│       │   ├── controller\TrackingController.java
│       │   ├── entity\TrackingEvent.java
│       │   ├── repository\TrackingRepository.java
│       │   ├── service\TrackingService.java
│       │   └── TrackingServiceApplication.java
│       ├── src\main\resources\application.properties
│       ├── src\test\java\com\swiftdispatch\tracking\TrackingServiceApplicationTests.java
│       ├── pom.xml
│       └── mvnw / mvnw.cmd
│
└── Documents\FleetFlow\frontend\            <-- Frontend Application Directory
    ├── src\
    │   ├── components\                      (UI subcomponents)
    │   ├── data\                            (Static mock data files)
    │   │   ├── notifications.ts             (Initial notification mocks)
    │   │   ├── operations.ts                (Courier & fleet stats mocks)
    │   │   ├── shipments.ts                 (Initial shipment mocks)
    │   │   └── tracking.ts                  (Route coordinates & timeline mocks)
    │   ├── layouts\
    │   │   └── DashboardLayout.tsx          (Navigation sidebar & app frame)
    │   ├── lib\                             (In-memory stores & fake APIs)
    │   │   ├── notificationApi.ts           (Mock API returning store promises)
    │   │   ├── notificationStore.ts         (In-memory notification state)
    │   │   ├── shipmentApi.ts               (Mock API returning store promises)
    │   │   └── shipmentStore.ts             (In-memory shipment state)
    │   ├── pages\
    │   │   ├── Admin.tsx                    (Fleet operations center)
    │   │   ├── BookShipment.tsx             (Shipment booking form & price calculator)
    │   │   ├── Dashboard.tsx                (Main overview dashboard & charts)
    │   │   ├── Landing.tsx                  (Public marketing landing page)
    │   │   ├── Login.tsx                    (Authentication screen)
    │   │   ├── Notifications.tsx            (Alerts and updates list)
    │   │   ├── Settings.tsx                 (User profile preferences)
    │   │   ├── Shipments.tsx                (Shipment listing and filter)
    │   │   └── TrackShipment.tsx            (Leaflet map & tracking timeline)
    │   ├── App.tsx                          (React Router route configuration)
    │   ├── index.css                        (Tailwind CSS v4 root styling)
    │   └── main.tsx                         (Vite entry point)
    ├── package.json                         (Dependencies & scripts)
    ├── tsconfig.json / tsconfig.app.json
    └── vite.config.ts                       (Vite + React + Tailwind v4 plugin)
```

> [!IMPORTANT]
> There is **no parent root `pom.xml`** in `C:\Users\ayith\Downloads\BACKEND`. Each microservice is an independent Maven project. There is also no frontend directory inside `Downloads\BACKEND`. All frontend code resides under `C:\Users\ayith\Documents\FleetFlow\frontend`.

---

## 3. Microservice Specifications & API Contracts

### 3.1 Eureka Server (`eureka-server`)
- **Port:** 8761
- **Technology:** Spring Boot 4.1.1, Spring Cloud Netflix Eureka Server (`@EnableEurekaServer`).
- **Configuration:** `eureka.client.register-with-eureka=false`, `eureka.client.fetch-registry=false`.
- **Purpose:** Central service registry for dynamic discovery.
- **Current Issue:** None. Successfully starts and passes `contextLoads()`.

---

### 3.2 API Gateway (`api-gateway`)
- **Port:** 8080
- **Technology:** Spring Cloud Gateway (WebFlux / Netty), JJWT 0.12.6.
- **Routing Configuration (`application.properties`):**
  - `/api/auth/**` -> StripPrefix=1 -> `http://localhost:8081` (PermitAll)
  - `/api/shipments/**` -> StripPrefix=1 -> `http://localhost:8082` (Filtered by `JwtGatewayFilterFactory`)
  - `/api/tracking/**` -> StripPrefix=1 -> `http://localhost:8083` (Filtered by `JwtGatewayFilterFactory`)
  - `/api/notifications/**` -> StripPrefix=1 -> `http://localhost:8084` (Filtered by `JwtGatewayFilterFactory`)
- **Security Logic (`JwtGatewayFilterFactory.java`):**
  - Inspects `Authorization` header for `Bearer <token>`.
  - Parses and verifies HMAC-SHA key generated from `jwt.secret`.
  - Responds with `401 UNAUTHORIZED` if token is missing, invalid, or expired.
- **Defects & Architectural Gaps:**
  1. **Bypasses Eureka:** Uses hardcoded `http://localhost:808x` URIs instead of `lb://<service-name>`.
  2. **Duplicate CORS:** Defines `CorsConfig.java` (`CorsWebFilter` bean) AND `spring.cloud.gateway.server.webflux.globalcors` in properties. Having both can result in duplicate `Access-Control-Allow-Origin` headers, causing modern browsers to reject cross-origin requests.
  3. **No Identity Forwarding:** When JWT is validated, the gateway does not forward user identity claims (e.g. `X-User-Email`, `X-User-Role`, `X-User-Id`) as HTTP request headers to downstream services.
  4. **Unprotected Direct Service Ports:** Downstream services (8081-8084) are accessible directly without going through the gateway, bypassing JWT verification.

---

### 3.3 Authentication Service (`auth-service`)
- **Port:** 8081
- **Database:** `jdbc:postgresql://localhost:5432/swift_auth`
- **Security:** Spring Security 7.x stateless filter chain (`BCryptPasswordEncoder`, CSRF disabled, public `/auth/login` and `/auth/register`).
- **Entity (`User.java`):**
  - Table: `users`
  - Fields: `id` (Long, PK), `name` (String, not null), `email` (String, unique, not null), `password` (String, not null, BCrypt-hashed), `phone` (String), `role` (String, default "CUSTOMER").
- **API Endpoints:**

| Method | Endpoint | Request Body | Response (Success) | Response (Error) | Notes |
|---|---|---|---|---|---|
| `POST` | `/auth/register` | `User` JSON (`name`, `email`, `password`, `phone`, `role`) | `200 OK`: `{"message": "Registration successful"}` | `200 OK`: `{"message": "Email already registered"}` / `400 Bad Request` | **Defect:** Returns 200 OK on existing email instead of 409 Conflict. Directly binds JPA entity in `@RequestBody`. |
| `POST` | `/auth/login` | `LoginRequest` JSON (`email`, `password`) | `200 OK`: `{"message": "Login successful", "token": "<jwt>"}` | `401 UNAUTHORIZED`: `{"message": "Invalid email or password"}` | Issues token with subject = email, 24h expiration. |

---

### 3.4 Shipment Service (`shipment-service`)
- **Port:** 8082
- **Database:** `jdbc:postgresql://localhost:5432/swift_shipment`
- **Entity (`Shipment.java`):**
  - Table: `shipments`
  - Fields: `id` (Long, PK), `trackingNumber` (String, unique, not null), `customerId` (Long), `senderName` (String), `senderPhone` (String), `pickupAddress` (String), `receiverName` (String), `receiverPhone` (String), `deliveryAddress` (String), `packageDescription` (String), `weight` (Double), `status` (String), `createdAt` (LocalDateTime).
- **API Endpoints:**

| Method | Endpoint | Request Body | Response (Success) | Response (Error) | Notes |
|---|---|---|---|---|---|
| `POST` | `/shipments` | `Shipment` JSON | `200 OK`: Saved `Shipment` JSON | `500 Internal Error` | Auto-generates `SD` + 8 hex chars. Sets status to `"BOOKED"`. Direct entity exposure without DTO. |
| `GET` | `/shipments` | None | `200 OK`: `List<Shipment>` | `500 Internal Error` | Returns all shipments without pagination or customer filtering. |
| `GET` | `/shipments/{trackingNumber}` | None | `200 OK`: `Shipment` JSON | `500 Internal Error` | **Defect:** Throws `RuntimeException("Shipment not found")`, producing HTTP 500 instead of HTTP 404 Not Found. |

- **Missing Operations:** No endpoint to update status (`PUT /shipments/{id}/status`), assign couriers, update addresses, or cancel shipments.

---

### 3.5 Tracking Service (`tracking-service`)
- **Port:** 8083
- **Database:** `jdbc:postgresql://localhost:5432/swift_tracking`
- **Entity (`TrackingEvent.java`):**
  - Table: `tracking_events`
  - Fields: `id` (Long, PK), `trackingNumber` (String), `latitude` (Double), `longitude` (Double), `location` (String), `status` (String), `timestamp` (LocalDateTime).
- **API Endpoints:**

| Method | Endpoint | Request Body | Response (Success) | Response (Error) | Notes |
|---|---|---|---|---|---|
| `POST` | `/tracking/update` | `TrackingEvent` JSON | `200 OK`: Saved `TrackingEvent` | `500 Internal Error` | Automatically sets `timestamp = LocalDateTime.now()`. |
| `GET` | `/tracking/{trackingNumber}` | None | `200 OK`: `List<TrackingEvent>` | `500 Internal Error` | Returns history ordered by `timestamp DESC`. |

- **Missing Operations:** No telemetry stream endpoint, no GPS distance calculation, no current active courier location endpoint, and no automated initial event creation when a shipment is created.

---

### 3.6 Notification Service (`notification-service`)
- **Port:** 8084
- **Database:** `jdbc:postgresql://localhost:5432/swift_notification`
- **Entity (`Notification.java`):**
  - Table: `notifications`
  - Fields: `id` (Long, PK), `userId` (Long), `trackingNumber` (String), `message` (String), `type` (String), `readStatus` (boolean), `createdAt` (LocalDateTime).
- **API Endpoints:**

| Method | Endpoint | Request Body | Response (Success) | Response (Error) | Notes |
|---|---|---|---|---|---|
| `POST` | `/notifications` | `Notification` JSON | `200 OK`: Saved `Notification` | `500 Internal Error` | Sets `createdAt = LocalDateTime.now()`, `readStatus = false`. |
| `GET` | `/notifications/user/{userId}` | None | `200 OK`: `List<Notification>` | `500 Internal Error` | Ordered by `createdAt DESC`. |

- **Missing Operations:** No endpoint to mark a notification as read (`PATCH /notifications/{id}/read` or `PUT /notifications/{userId}/read-all`), no delete endpoint.

---

## 4. Frontend-to-Backend Integration Map & Contract Discrepancies

### 4.1 Detailed Integration Mapping

| Page / Component | Current Implementation | Target Backend Endpoint (via Gateway) | Data & Contract Mismatches |
|---|---|---|---|
| **Login (`/login`)** | In-memory `setTimeout(700ms)` -> redirect to `/dashboard`. Hardcoded credentials `alex@fleetflow.com`. | `POST /api/auth/login` (`{"email", "password"}`) | No token storage (`localStorage`/cookie). No global AuthContext or token interceptor. No route protection in `App.tsx`. |
| **Registration (None)** | Does not exist in UI. | `POST /api/auth/register` | UI lacks registration form to collect `name`, `email`, `password`, `phone`. |
| **Dashboard (`/dashboard`)** | Reads `shipmentApi.getAll()` from in-memory `shipmentStore`. Line chart uses static `activityData`. | `GET /api/shipments` | Backend returns entity without `progress`, `eta`, or `updated` strings. Volume chart data is purely static in UI. |
| **Shipments (`/shipments`)** | Reads `shipmentApi.getAll()`. Local client-side search and status filter ("All", "In Transit", "Delivered", "Delayed"). | `GET /api/shipments` | Schema mismatch: Frontend expects `origin`, `destination`, `eta`, `progress`, `updated`. Backend returns `pickupAddress`, `deliveryAddress`, `createdAt`. Backend has no pagination. |
| **Book Shipment (`/book`)** | Form posts to `shipmentApi.create(...)`. Unawaited Promise bug causes `{trackingNumber}` to render blank. | `POST /api/shipments` | **Field Name Mismatches:**<br>• Frontend: `sender`, `recipient`, `origin`, `destination`, `weight`, `speed`, `pickupDate`<br>• Backend: `senderName`, `receiverName`, `pickupAddress`, `deliveryAddress`, `packageDescription`, `weight`, `customerId` |
| **Track Shipment (`/track`)** | Looks up shipment from `shipmentApi`, then queries hardcoded object dictionary in `data/tracking.ts`. Leaflet renders polyline and vehicle pin. | `GET /api/shipments/{trackingNumber}` and `GET /api/tracking/{trackingNumber}` | Backend returns flat event list (`lat`, `lng`, `location`, `status`, `timestamp`). Backend lacks route polyline coordinate arrays, courier name/vehicle details, and distance remaining calculations. |
| **Notifications (`/notifications`)** | Reads `notificationApi.getAll()`, `markAsRead()`, `markAllAsRead()` against in-memory array. | `GET /api/notifications/user/{userId}`<br>`PATCH /api/notifications/{id}/read` | **Field Name Mismatches:**<br>• Frontend: `id: string`, `title`, `message`, `time`, `read: boolean`<br>• Backend: `id: Long`, `message`, `readStatus: boolean`, `createdAt`<br>Backend lacks `title` field and has no read status update endpoints. |
| **Admin Operations (`/admin`)** | Renders static `couriers`, `fleetStats`, `operationalAlerts` from `data/operations.ts`. | **None exists in backend.** | Backend has no Courier service, no Fleet table, and no Operations controller. |
| **Settings (`/settings`)** | Static form with local toggle state for notifications and dark mode. | `GET /api/auth/me` or User profile endpoint | Backend `auth-service` has no user profile retrieval or update endpoints. |

---

### 4.2 Data Schema Drift Analysis

```
FRONTEND EXPECTATION (TypeScript)           BACKEND ENTITY (JPA)
---------------------------------           --------------------
// Shipment                                 // Shipment
id: string                                  id: Long
trackingNumber: string ("SD-48291")         trackingNumber: String ("SD5E91AC42")
origin: string                              pickupAddress: String
destination: string                         deliveryAddress: String
status: "In Transit" | "Delivered"...       status: "BOOKED"
eta: string ("Tomorrow, 2:30 PM")           [MISSING IN BACKEND]
progress: number (68)                       [MISSING IN BACKEND]
updated: string ("8 min ago")               createdAt: LocalDateTime
[MISSING IN FRONTEND]                       customerId: Long
[MISSING IN FRONTEND]                       senderPhone: String
[MISSING IN FRONTEND]                       receiverPhone: String
[MISSING IN FRONTEND]                       packageDescription: String

// Notification                             // Notification
id: string (UUID)                           id: Long (Identity)
title: string                               [MISSING IN BACKEND]
message: string                             message: String
read: boolean                               readStatus: boolean
time: string ("10 min ago")                 createdAt: LocalDateTime
type: "shipment"|"delay"|"system"           type: String
```

---

## 5. Audit Findings: Confirmed Issues vs. Unverified Concerns

### 5.1 Confirmed Issues (Verified with Test / Build Evidence)

#### 1. Frontend TypeScript Compilation Failure
- **Evidence:** Executed `npm run build` (`tsc -b && vite build`) in `C:\Users\ayith\Documents\FleetFlow\frontend`.
- **Compiler Output:**
  ```
  src/pages/BookShipment.tsx(86,31): error TS2339: Property 'trackingNumber' does not exist on type 'Promise<Shipment>'.
  src/pages/BookShipment.tsx(89,35): error TS2339: Property 'trackingNumber' does not exist on type 'Promise<Shipment>'.
  src/pages/BookShipment.tsx(92,35): error TS2339: Property 'trackingNumber' does not exist on type 'Promise<Shipment>'.
  ```
- **Root Cause:** In `BookShipment.tsx` lines 76-94, `shipmentApi.create(...)` returns a `Promise<Shipment>` but is called without `await`. Consequently, `newShipment.trackingNumber` evaluates on the Promise object, resulting in compilation failure and a runtime bug where the tracking number is displayed as blank/undefined.

#### 2. Backend Test Failures on All JPA-Backed Microservices
- **Evidence:** Executed `.\mvnw.cmd test` on `auth-service` and `shipment-service`.
- **Surefire Output:**
  ```
  [INFO] Running com.swiftdispatch.auth.AuthServiceApplicationTests
  WARN --- org.hibernate.orm.jdbc.error : HHH000247: ErrorCode: 0, SQLState: 28P01
  WARN --- org.hibernate.orm.jdbc.error : FATAL: password authentication failed for user "postgres"
  Caused by: org.hibernate.HibernateException: Unable to determine Dialect without JDBC metadata
  [ERROR] Tests run: 1, Failures: 0, Errors: 1, Skipped: 0
  [INFO] BUILD FAILURE
  ```
- **Root Cause:** `@SpringBootTest` loads the entire application context and attempts a real JDBC connection to `jdbc:postgresql://localhost:5432/swift_auth` using hardcoded credentials. Because there is no test profile, H2 fallback, or Testcontainer configured, running tests fails immediately.

#### 3. Frontend Fully Disconnected from Backend
- **Evidence:** Searched `C:\Users\ayith\Documents\FleetFlow\frontend\src` for `fetch`, `axios`, or backend gateway ports (`8080`). Zero occurrences found.
- **Root Cause:** Application was built as a static UI prototype using in-memory arrays and mocked timers.

#### 4. API Gateway Bypasses Service Discovery
- **Evidence:** `api-gateway/src/main/resources/application.properties` explicitly configures:
  ```properties
  spring.cloud.gateway.server.webflux.routes[0].uri=http://localhost:8081
  spring.cloud.gateway.server.webflux.routes[1].uri=http://localhost:8082
  spring.cloud.gateway.server.webflux.routes[2].uri=http://localhost:8083
  spring.cloud.gateway.server.webflux.routes[3].uri=http://localhost:8084
  ```
- **Impact:** Eliminates the benefits of Eureka service discovery, dynamic port mapping, and load balancing (`lb://`).

#### 5. Conflicting CORS Configuration in Gateway
- **Evidence:** `api-gateway` contains `CorsConfig.java` defining a `CorsWebFilter` bean AND declares `spring.cloud.gateway.server.webflux.globalcors.*` in `application.properties`.
- **Impact:** Spring Cloud Gateway evaluates both, which frequently injects duplicate `Access-Control-Allow-Origin` response headers, causing browsers to reject API calls.

#### 6. JWT Filter Fails to Propagate User Context
- **Evidence:** In `JwtGatewayFilterFactory.java`, the filter validates the token signature but does not mutate the downstream request headers (`exchange.mutate().request(...)`) to inject `X-User-Id`, `X-User-Email`, or `X-User-Roles`.
- **Impact:** Downstream services cannot identify which user initiated a request unless they re-parse the JWT token themselves.

#### 7. Missing Error Handling & HTTP Status Code Contract Violations
- **Evidence:**
  - `AuthController.java`: Returns `200 OK` with `{"message": "Email already registered"}` when email collision occurs, instead of `409 CONFLICT` or `400 BAD REQUEST`.
  - `ShipmentService.java`: Throws `new RuntimeException("Shipment not found")`, which produces an unhandled `500 INTERNAL SERVER ERROR` instead of `404 NOT FOUND`.
  - No `@ControllerAdvice` or global exception handlers exist in any microservice.

#### 8. Absence of Unit and Integration Tests
- **Evidence:** Every service has only a single empty `contextLoads()` test class.
- **Impact:** Zero regression protection, no validation of business logic, and no test coverage for authentication or routing.

---

### 5.2 Unverified Concerns

1. **Production Load & Latency on PostgreSQL Connections:**
   Each of the 4 data services maintains its own Hikari connection pool pointing to separate PostgreSQL databases on the same host. Concurrent high loads with unindexed queries could cause connection pool exhaustion.
2. **Real-Time GPS Telemetry Ingestion Architecture:**
   The current tracking model uses REST HTTP POST updates (`/tracking/update`). For real-time courier tracking (hundreds of couriers updating every 3 seconds), an event broker (Kafka / RabbitMQ) or WebSocket / MQTT gateway will be required in production to avoid database write lock bottlenecks.

---

## 6. Security & Configuration Risks

### 6.1 Critical Vulnerabilities & Misconfigurations

1. **Hardcoded Database Credentials in Repository:**
   - Every service with a database (`auth-service`, `shipment-service`, `tracking-service`, `notification-service`) contains plaintext PostgreSQL usernames and passwords in `src/main/resources/application.properties`.
   - **Remediation:** Externalize to environment variables:
     ```properties
     spring.datasource.url=${SPRING_DATASOURCE_URL:jdbc:postgresql://localhost:5432/swift_auth}
     spring.datasource.username=${SPRING_DATASOURCE_USERNAME:postgres}
     spring.datasource.password=${SPRING_DATASOURCE_PASSWORD:}
     ```

2. **Hardcoded JWT Secret Across Multiple Codebases:**
   - `api-gateway` and `auth-service` both have the exact same symmetric signing key hardcoded in `application.properties`.
   - **Remediation:** Externalize `jwt.secret` to a mandatory environment variable `${JWT_SECRET}`.

3. **Unprotected Downstream Microservices:**
   - `shipment-service` (8082), `tracking-service` (8083), and `notification-service` (8084) do not have Spring Security or JWT verification filters enabled.
   - Anyone on the local network can bypass the Gateway and call `http://localhost:8082/shipments` directly without authentication.
   - **Remediation:** Bind microservice listeners to `127.0.0.1` or validate internal gateway secret tokens/mutual TLS.

4. **Missing Input Validation:**
   - Controllers lack `@Valid` annotations on `@RequestBody` parameters.
   - No validation constraints (`@NotBlank`, `@Email`, `@Positive`, `@Size`) exist on entity or DTO classes. Invalid payloads (e.g., negative weights, malformed emails) are directly saved to the database.

5. **Entity Exposure Over API Boundary:**
   - Controllers accept and return raw Hibernate entities (`User`, `Shipment`, `TrackingEvent`, `Notification`).
   - This risks over-posting vulnerabilities and leaking internal columns (e.g. hashed passwords, internal sequence IDs).

---

## 7. Missing Features for a Functional Logistics Platform

To fulfill the requirements of a complete, end-to-end logistics platform that brings the frontend UI to life, the following capabilities must be implemented:

1. **Authentication & Session Management on Frontend:**
   - HTTP Client utility (Axios or Fetch with JWT interceptor).
   - React `AuthContext` to store user state and token in `localStorage`.
   - Protected route wrapper (`<ProtectedRoute />`) in `App.tsx` redirecting unauthenticated users to `/login`.
   - User registration modal or screen.

2. **Shipment Lifecycle State Machine:**
   - Status transitions: `BOOKED` -> `PICKED_UP` -> `IN_TRANSIT` -> `OUT_FOR_DELIVERY` -> `DELIVERED` (or `DELAYED`, `CANCELLED`).
   - Controller endpoints for updating shipment status (`PATCH /shipments/{trackingNumber}/status`).

3. **Telemetry & Real-Time Tracking Integration:**
   - Service logic to automatically seed an initial tracking event when a shipment is created.
   - Endpoints to fetch current courier coordinate location and delivery route polylines.
   - Simulated or scheduled courier progress updates to demonstrate live movement on the Leaflet map.

4. **Notification Event Hooks & Read Status Management:**
   - Automatic notification creation when a shipment is booked or changes status.
   - Endpoints for `PATCH /notifications/{id}/read` and `PUT /notifications/user/{userId}/read-all`.

5. **Courier & Fleet Operations Domain (Admin View):**
   - Backend entity and controller for Couriers and Fleet statistics to power `/admin`.
   - Endpoints for active courier roster and fleet health metrics.

6. **Automated Database Seeding & Migrations:**
   - Database initialization script or `CommandLineRunner` to seed test users (e.g. `alex@fleetflow.com`), active shipments, tracking events, and couriers so the application is immediately testable upon launch.

---

## 8. Recommended Implementation Order with Dependencies

The following phased roadmap preserves existing working components while systematically resolving bugs and connecting the full stack:

```mermaid
flowchart LR
    P1["Phase 1:\nBuild & Environment\nRemediation"] --> P2["Phase 2:\nGateway & Discovery\nAlignment"]
    P2 --> P3["Phase 3:\nService Contracts &\nData Model Sync"]
    P3 --> P4["Phase 4:\nFrontend API Client &\nAuth Integration"]
    P4 --> P5["Phase 5:\nTracking Telemetry &\nNotification Hooks"]
    P5 --> P6["Phase 6:\nFleet/Admin Domain &\nE2E Testing"]
```

### Phase 1: Build & Environment Remediation
- **Goal:** Get all builds and test commands green.
- Fix TypeScript unawaited Promise bug in `BookShipment.tsx`.
- Configure H2 in-memory databases or test configuration profiles (`application-test.properties`) for `auth-service`, `shipment-service`, `tracking-service`, and `notification-service` so `mvnw test` succeeds without a live PostgreSQL instance.
- Externalize database credentials and JWT secrets to environment variables with fallback defaults.

### Phase 2: Gateway & Service Discovery Alignment
- **Goal:** Enable reliable routing through API Gateway.
- Update `api-gateway` route definitions to use Eureka logical URIs (`lb://auth-service`, `lb://shipment-service`, etc.).
- Clean up Gateway CORS configuration to prevent duplicate headers.
- Enhance `JwtGatewayFilterFactory` to forward `X-User-Email` and `X-User-Id` downstream.

### Phase 3: Service Contracts & Data Model Synchronization
- **Goal:** Align backend controller payloads with frontend requirements.
- Add DTOs for `CreateShipmentRequest` supporting both UI naming conventions (`origin`/`destination` and `pickupAddress`/`deliveryAddress`).
- Add shipment status update endpoint (`PATCH /shipments/{trackingNumber}/status`).
- Add notification read/read-all endpoints and include `title` in Notification entity/DTO.
- Implement Global Exception Handlers (`@RestControllerAdvice`) returning structured RFC-7807 problem details with correct HTTP status codes (400, 401, 404, 409).

### Phase 4: Frontend API Client & Authentication Integration
- **Goal:** Replace frontend mock stores with real HTTP calls.
- Build centralized `apiClient.ts` with base URL pointing to Gateway (`http://localhost:8080/api`) and automatic `Authorization: Bearer <token>` injection.
- Implement real `authApi.ts`, `shipmentApi.ts`, and `notificationApi.ts`.
- Integrate `AuthContext` to persist tokens and protect private routes (`/dashboard`, `/shipments`, `/book`, `/track`, `/notifications`, `/admin`).
- Add a user registration modal/form on the login page.

### Phase 5: Tracking Telemetry & Event Synchronization
- **Goal:** Bring the interactive Leaflet map and tracking timeline to life with real data.
- Automatically emit an initial tracking event when a shipment is created.
- Provide route coordinate points and courier location calculated from origin/destination cities.
- Connect `TrackShipment.tsx` to query live tracking events from `GET /api/tracking/{trackingNumber}`.

### Phase 6: Fleet / Admin Domain & End-to-End Verification
- **Goal:** Complete the remaining UI pages and verify full system flow.
- Implement courier & fleet operations endpoint in backend to serve `/admin`.
- Add test suites: Unit tests for services and controllers, integration tests verifying Gateway routing and authentication.
- Create automated database initialization script for PostgreSQL.

---

## 9. Build, Test, and Run Commands

### 9.1 Prerequisites
- **Java:** JDK 21 (Adoptium Temurin 21 installed on system)
- **Node.js:** Node v20+ / npm v10+ (Vite 8.3, React 19)
- **Database:** PostgreSQL 17 (Service running on `localhost:5432`)
- **Maven:** Uses the embedded Maven Wrapper (`mvnw.cmd`) in each service directory.

---

### 9.2 Database Setup Command (PostgreSQL)
Before starting services for the first time, execute the following SQL commands in PostgreSQL:

```sql
CREATE DATABASE swift_auth;
CREATE DATABASE swift_shipment;
CREATE DATABASE swift_tracking;
CREATE DATABASE swift_notification;
```

---

### 9.3 Service Build & Test Commands

#### Backend Services (Run from workspace root `C:\Users\ayith\Downloads\BACKEND`):

```powershell
# 1. Eureka Server
cd eureka-server; .\mvnw.cmd clean test; cd ..

# 2. API Gateway
cd api-gateway; .\mvnw.cmd clean test; cd ..

# 3. Auth Service
cd auth-service; .\mvnw.cmd clean test; cd ..

# 4. Shipment Service
cd shipment-service; .\mvnw.cmd clean test; cd ..

# 5. Tracking Service
cd tracking-service; .\mvnw.cmd clean test; cd ..

# 6. Notification Service
cd notification-service; .\mvnw.cmd clean test; cd ..
```

#### Frontend Application (Run from `C:\Users\ayith\Documents\FleetFlow\frontend`):

```powershell
cd C:\Users\ayith\Documents\FleetFlow\frontend

# Install dependencies
npm install

# Run TypeScript build (will currently fail until TS2339 is fixed)
npm run build

# Run development server
npm run dev
```

---

### 9.4 Recommended Startup Order & Health Endpoints

When launching the complete platform, start processes in the following sequence:

| Order | Service | Port | Directory | Verification / Health Endpoint |
|---|---|---|---|---|
| 1 | **PostgreSQL** | 5432 | System Service | `Test-NetConnection -Port 5432 -ComputerName localhost` |
| 2 | **Eureka Server** | 8761 | `BACKEND\eureka-server` | `http://localhost:8761` (Eureka Dashboard) |
| 3 | **Auth Service** | 8081 | `BACKEND\auth-service` | `http://localhost:8081/actuator/health` |
| 4 | **Shipment Service** | 8082 | `BACKEND\shipment-service` | `http://localhost:8082/actuator/health` |
| 5 | **Tracking Service** | 8083 | `BACKEND\tracking-service` | `http://localhost:8083/actuator/health` |
| 6 | **Notification Service** | 8084 | `BACKEND\notification-service` | `http://localhost:8084/actuator/health` |
| 7 | **API Gateway** | 8080 | `BACKEND\api-gateway` | `http://localhost:8080/actuator/health` |
| 8 | **Frontend UI** | 5173 | `FleetFlow\frontend` | `http://localhost:5173` |

---

## 10. Conclusion & Request for Implementation Approval

The existing codebase provides a solid modern foundation:
- The backend microservice layout adheres to standard Spring Boot 4 / Cloud design patterns.
- The frontend features a polished, responsive, dark-mode design system using React 19, Tailwind CSS v4, Lucide icons, Recharts, and Leaflet.

However, the application is currently non-functional as an end-to-end platform due to the frontend being completely mock-driven, a breaking TypeScript compile error, hardcoded credentials causing test failures, and key domain gaps between frontend expectations and backend REST contracts.

**Next Steps:**
Please review this audit report. Upon your approval, we will proceed to execute the recommended implementation roadmap starting with **Phase 1: Build & Environment Remediation**.

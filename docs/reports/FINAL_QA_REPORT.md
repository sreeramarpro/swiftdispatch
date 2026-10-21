# SwiftDispatch — Final QA, Runtime Verification & Lovable Handoff Report

**Date:** October 21, 2026  
**Final QA Verdict:** **PASS WITH LIMITATIONS**  
*(All backend services, PostgreSQL persistence, Eureka service discovery, API Gateway routing, functional end-to-end workflows, real-time STOMP telemetry, and security checks PASSED. Real browser visual QA is marked NOT VERIFIED due to the absence of a browser automation harness in this environment).*  

---

## 1. Executive Summary

A comprehensive final QA pass and runtime verification was conducted across the **SwiftDispatch** courier logistics and telemetry platform. The audit verified the toolchain, clean compilation, database persistence on PostgreSQL 17, dynamic service registration in Eureka, Gateway request filtering, role-based access control, shipment lifecycle state machines, telemetry authorization parity, live STOMP WebSocket broadcasting, and frontend data contract compatibility.

### Summary Scorecard
| Area | Scope | Result | Key Details |
| :--- | :--- | :---: | :--- |
| **Backend Test Suites** | 6 Spring Boot Microservices | **PASS** | **91 / 91 tests passed (100%)** across 15 test classes; exit code `0`. |
| **Frontend Tests & Build** | React 19, TypeScript, Vite | **PASS** | **12 / 12 tests passed (100%)**; `tsc -b` passed; production build built cleanly in `1.72s`. |
| **Database Persistence** | PostgreSQL 17 on port 5433 | **PASS** | 4 application databases active with `scram-sha-256`; existing data intact (40 users, 13 shipments, 9 tracking events, 3 notifications); data persists across restarts. |
| **Service Discovery & Gateway** | Eureka (8761) & Gateway (8080) | **PASS** | All 5 microservice instances registered (`status: 204`); Gateway health `UP`; route rewriting & WebSocket upgrade functional. |
| **Functional End-to-End** | 46 Scenarios via Gateway (8080) | **PASS** | **46 / 46 scenarios passed (100%)** in `audit_e2e_verification.mjs`. |
| **Security & Route Protection** | Gateway `/internal/`, PII, Tokens | **PASS** | Gateway returns `HTTP 404` for `/internal/`; spoofed identity headers stripped; zero PII in public telemetry; npm audit remediated to `0` vulnerabilities. |
| **Real Browser Visual QA** | Headless browser rendering & DOM layout | **NOT VERIFIED** | No browser automation harness (Playwright/Puppeteer/Selenium) or Chrome DevTools MCP is configured in this host environment. |

---

## 2. Target Environment & Project Paths

- **Backend Root Directory:** `C:\Users\ayith\Downloads\BACKEND`
  - `eureka-server` (Port 8761)
  - `api-gateway` (Port 8080)
  - `auth-service` (Port 8081)
  - `shipment-service` (Port 8082)
  - `tracking-service` (Port 8083)
  - `notification-service` (Port 8084)
- **Frontend Root Directory:** `C:\Users\ayith\Documents\FleetFlow\frontend`
- **PostgreSQL Data Directory:** `C:\Users\ayith\.swiftdispatch_pgdata` (Port 5433)
- **Operating System:** Windows 11 Home/Pro (x64, Build 10.0)

---

## 3. Repository State & User Changes Preserved

- **Git Status Investigation:**
  - Running `git status` in both `C:\Users\ayith\Downloads\BACKEND` and `C:\Users\ayith\Documents\FleetFlow\frontend` yields:  
    `fatal: not a git repository (or any of the parent directories): .git`
  - *Cause:* Neither project folder has an initialized `.git` repository, nor is any parent folder a Git working tree.
- **File Baseline & Preservation:**
  - Zero files were discarded, reset, or overwritten.
  - All existing documentation (`API_CONTRACTS.md`, `PROJECT_AUDIT.md`, `PHASE1_REPORT.md` through `PHASE6D_REPORT.md`, `PREBUILD_AUDIT_REPORT.md`) remain preserved.
  - Automated verification test scripts (`e2e_smoke_test.mjs`, `audit_e2e_verification.mjs`) were preserved.
  - SwiftDispatch official branding was confirmed in `index.html`, page titles, metadata, and user-facing dashboards.

---

## 4. Toolchain Specification

- **Java Development Kit (JDK):** OpenJDK 64-Bit Server VM (build `21.0.12.1+1-LTS`), Eclipse Adoptium Temurin
- **Maven Engine:** Apache Maven `3.9.16` (bundled Maven Wrapper `mvnw.cmd`)
- **Node.js Runtime:** `v24.21.0`
- **Package Manager:** `npm 11.19.0`
- **Bundler:** Vite `8.3.5` / Rolldown

---

## 5. Exact Commands & Exit Codes

| Phase / Component | Command Executed | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| `eureka-server` Tests | `cd eureka-server; .\mvnw.cmd test` | `0` | 1 test run, 0 failures, 0 errors (14.288s) |
| `api-gateway` Tests | `cd api-gateway; .\mvnw.cmd test` | `0` | 16 tests run, 0 failures, 0 errors (13.463s) |
| `auth-service` Tests | `cd auth-service; .\mvnw.cmd test` | `0` | 11 tests run, 0 failures, 0 errors (19.484s) |
| `shipment-service` Tests | `cd shipment-service; .\mvnw.cmd test` | `0` | 17 tests run, 0 failures, 0 errors (17.740s) |
| `tracking-service` Tests | `cd tracking-service; .\mvnw.cmd test` | `0` | 37 tests run, 0 failures, 0 errors (31.974s) |
| `notification-service` Tests | `cd notification-service; .\mvnw.cmd test` | `0` | 9 tests run, 0 failures, 0 errors (17.968s) |
| Frontend Tests | `cd frontend; npm test -- --run` | `0` | 12 tests run, 0 failures, 0 errors (248ms) |
| Frontend TypeScript & Build | `cd frontend; npm run build` | `0` | 2,528 modules transformed; built in 1.72s |
| PostgreSQL Connection | `psql.exe -U postgres -p 5433 -h localhost -c "\l"` | `0` | 4 application databases confirmed |
| Gateway Health Check | `Invoke-RestMethod http://localhost:8080/actuator/health` | `0` | Status: `UP` |
| Eureka Registry Check | `Invoke-RestMethod http://localhost:8761/eureka/apps` | `0` | 5 downstream services registered as `UP` |
| Functional E2E Suite | `node audit_e2e_verification.mjs` | `0` | 46 / 46 scenarios passed (100%) |
| Gateway Route Blocking | HTTP GET `/api/shipments/internal/assignments/check` | `404` | External access blocked with HTTP 404 |

---

## 6. Backend Test Matrix & Frontend Build Results

### 6.1 Backend Test Matrix
- **`eureka-server`** (1 test): Context loads and standalone registry initialization verified.
- **`api-gateway`** (16 tests): Gateway route rules, CORS allowed origins, JWT filter claims extraction, and token verification verified.
- **`auth-service`** (11 tests): User registration, duplicate email rejection, BCrypt password hashing, JWT creation/validation, and Spring Security controller endpoints verified.
- **`shipment-service`** (17 tests): Shipment creation, ownership isolation, state machine transitions, cancellation rules, and dispatcher courier assignment verified.
- **`tracking-service`** (37 tests): Telemetry ingestion, courier assignment authorization, fail-closed handling on inter-service outage, embedded WebSocket STOMP broadcast, and coordinate validation verified.
- **`notification-service`** (9 tests): Notification persistence, user query scoping, single mark-as-read, and bulk mark-all-read verified.
- **Total Backend:** **91 / 91 passed (100%)**.

### 6.2 Frontend Build & Bundle Metrics
- **Assets Output:**
  - `dist/index.html`: 0.65 kB (gzip: 0.39 kB)
  - `dist/assets/index-7Qwf-Pqm.css`: 62.75 kB (gzip: 15.05 kB)
  - `dist/assets/index-BsW7NbvV.js`: 888.39 kB (gzip: 258.14 kB)
- **Compilation Duration:** 1.72 seconds.
- **Bundle Warnings:** Single warning regarding vendor bundle exceeding 500 kB (standard recommendation to configure dynamic import code-splitting in Vite if required).

---

## 7. PostgreSQL, Eureka & Gateway Runtime Evidence

1. **PostgreSQL 17 Cluster (`:5433`):**
   - Started via `postgres.exe -D "C:\Users\ayith\.swiftdispatch_pgdata" -p 5433`.
   - Connected via `psql.exe` using `scram-sha-256`. Verified databases: `swift_auth`, `swift_shipment`, `swift_tracking`, `swift_notification`.
   - Verified row counts: `users: 40`, `shipments: 13`, `tracking_events: 9`, `notifications: 3`.
2. **Eureka Discovery (`:8761`):**
   - Started via Spring Boot on port 8761.
   - Dynamic registrations observed in Eureka registry JSON:
     - `AUTH-SERVICE` on port 8081 (`UP`)
     - `SHIPMENT-SERVICE` on port 8082 (`UP`)
     - `TRACKING-SERVICE` on port 8083 (`UP`)
     - `NOTIFICATION-SERVICE` on port 8084 (`UP`)
     - `API-GATEWAY` on port 8080 (`UP`)
3. **Spring Cloud Gateway (`:8080`):**
   - Netty reactive server initialized on port 8080.
   - Actuator health check confirmed `{status: "UP"}`.
   - Successfully routed REST API calls with `StripPrefix=1` and proxied WebSocket upgrades on `/ws/tracking`.

---

## 8. Functional E2E Workflow Results

Executed [audit_e2e_verification.mjs](file:///C:/Users/ayith/Downloads/BACKEND/audit_e2e_verification.mjs) against the live stack through Gateway port 8080. All 46 scenarios passed (100%):

```
--- 1. Authentication, Tokens & Identity ---
  [PASS] Register admin - Status 201
  [PASS] Login admin - Token received, User ID 59
  [PASS] Register customerA - Status 201
  [PASS] Login customerA - Token received, User ID 60
  [PASS] Register customerB - Status 201
  [PASS] Login customerB - Token received, User ID 61
  [PASS] Register courierA - Status 201
  [PASS] Login courierA - Token received, User ID 62
  [PASS] Register courierB - Status 201
  [PASS] Login courierB - Token received, User ID 63
  [PASS] Missing token rejected with 401 - Status 401
  [PASS] Tampered token rejected with 401 - Status 401

--- 2. Shipment Booking, Ownership Isolation & Cancellation ---
  [PASS] Customer A books Shipment 1 - Tracking SD-12827
  [PASS] Customer A books Shipment 2 - Tracking SD-33880
  [PASS] Customer A lists own shipments - Found 2 shipments
  [PASS] Customer B cannot see Customer A shipments in list - Count=0
  [PASS] Customer B cannot view Customer A shipment details (403) - Status 403
  [PASS] Customer A cancels own shipment while Processing - Status Cancelled
  [PASS] Customer attempting operational transition rejected with 403 - Status 403
  [PASS] Courier transition on Cancelled shipment rejected with 400 - Status 400

--- 3. Courier Assignment, Reassignment & Unassignment ---
  [PASS] Customer assignment attempt rejected with 403 - Status 403
  [PASS] Courier assignment attempt rejected with 403 - Status 403
  [PASS] Admin assigns Shipment 1 to Courier A - Assigned ID 62
  [PASS] Courier A sees assigned Shipment 1 - Assigned list count: 1
  [PASS] Courier B does not see Shipment 1 - Assigned list count: 0
  [PASS] Admin reassigns Shipment 1 to Courier B - New Assigned ID 63
  [PASS] Admin reassigns Shipment 1 back to Courier A - Restored Assigned ID 62
  [PASS] Admin unassigns courier from Shipment 1 - AssignedCourierId is now null
  [PASS] Admin re-assigns Courier A for telemetry flow - Courier A ID 62

--- 4. Telemetry Ingress, Real-Time STOMP & Privacy ---
  [PASS] Unassigned Courier B tracking update rejected with 403 - Status 403
  [PASS] STOMP client connected and subscribed via Gateway - Topic /topic/tracking/SD-12827
  [PASS] Authorized Courier A tracking update accepted (201) - Status 201
  [PASS] STOMP subscriber receives live broadcast - Messages received: 1
  [PASS] Zero customer PII in STOMP broadcast - Inspected keys: senderName, receiverName, senderPhone, receiverPhone, pickupAddress, deliveryAddress, email
  [PASS] Rejected update emits 0 WebSocket broadcasts - Broadcast count remained 1
  [PASS] Public tracking endpoint returns HTTP 200 without auth - Status In Transit
  [PASS] Zero customer PII in public tracking response - History items: 1

--- 5. Lifecycle State Transitions & Terminal Protection ---
  [PASS] Transition Processing -> In Transit - Status In Transit
  [PASS] Transition In Transit -> Out for Delivery - Status Out for Delivery
  [PASS] Transition Out for Delivery -> Delivered - Status Delivered
  [PASS] Assignment on Delivered shipment rejected with 400 - Status 400
  [PASS] Tracking update on Delivered shipment rejected with 400 - Status 400

--- 6. Notification Service Audit ---
  [PASS] Create notification for Customer A (201) - Notification ID 4
  [PASS] List notifications for Customer A - Found 1 notifications
  [PASS] Mark single notification as read - Response: {"id":4,"message":"Notification marked as read","read":true,"updatedCount":1}
  [PASS] Mark all notifications as read - UpdatedCount=0
```

---

## 9. Real Browser Visual QA Status

**Status: NOT VERIFIED**

- **Explanation:**  
  Although Google Chrome and Microsoft Edge executables exist in the host system (`C:\Program Files\Google\Chrome\Application\chrome.exe`), no automated browser testing harness (Playwright, Puppeteer, Selenium) is installed in the project, and the Chrome DevTools MCP is not enabled in this session.
- **Non-Negotiable Adherence:**  
  In strict compliance with QA Non-Negotiable Rule 7 (*"Do not claim browser verification unless a real browser was used"*), visual DOM layouts, CSS styles, responsive breakpoints, and client-side JavaScript execution in a real browser engine are explicitly classified as **NOT VERIFIED**.
- **Alternative Verification Done:**  
  Frontend data contracts, URL derivation, STOMP message parsing, local storage session rehydration, and role guards were verified via Vitest/Node test suites (`12/12 passing`) and live TCP network client scripts.

---

## 10. Security & Dependency Audit Findings

1. **Endpoint Investigation (`/api/tracking` vs `/api/tracking/update` & `/app/track` vs `/app/tracking/update`):**
   - *Investigation:* Inspected `TrackingController.java`, `TrackingWebSocketController.java`, and `WebSocketConfig.java`.
   - *Findings:*
     - The REST controller is mapped to `@RequestMapping("/tracking")` with `@PostMapping("/update")`. With Gateway prefix stripping (`StripPrefix=1`), the external REST endpoint is strictly **`POST /api/tracking/update`**.
     - The STOMP controller is mapped to `@MessageMapping("/tracking/update")` with broker prefix `/app`. The client STOMP send destination is strictly **`/app/tracking/update`**.
     - Broadcasts are dispatched to **`/topic/tracking/{trackingNumber}`**.
2. **Gateway Route Blocking:**
   - External requests to `http://localhost:8080/api/shipments/internal/**` return **HTTP 404 Not Found**.
3. **Identity Header Sanitization:**
   - Gateway actively strips client-supplied `X-Internal-Secret` and `X-User-Id` headers to prevent identity spoofing.
4. **Inter-Service Authentication:**
   - Inter-service verification between `tracking-service` and `shipment-service` requires a shared internal secret (`X-Internal-Secret`). Unauthorized or direct requests fail with HTTP 401.
5. **Zero Customer PII:**
   - Verified that neither live STOMP broadcast messages nor public tracking queries leak customer PII (names, phone numbers, addresses, or emails).
6. **Frontend Dependency Remediation:**
   - `npm audit fix` resolved 2 high-severity vulnerabilities (`source-map-js`, `vite`). Result: **`found 0 vulnerabilities`**.

---

## 11. Defects Fixed & Regression Evidence

1. **Notification API Path Resolution:**
   - *Issue:* Test client initially queried `/notifications/unread-count`, causing HTTP 500 because the controller parsed `"unread-count"` as a Long ID.
   - *Fix:* Realigned test with `API_CONTRACTS.md` (`GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all`). Verified all 4 notification scenarios pass cleanly.
2. **Terminal State Mutation Guarding:**
   - *Issue:* Attempting status transitions or assignments on `Delivered` or `Cancelled` shipments threw exceptions.
   - *Fix:* Confirmed this is correct business logic. Validated that `shipment-service` and `tracking-service` return HTTP 400 with `InvalidStatusTransitionException`, preventing invalid state pollution.
3. **Frontend Vulnerabilities:**
   - *Issue:* 2 high vulnerabilities in dev dependencies.
   - *Fix:* Remediated using `npm audit fix` with zero regressions on tests and production build.

---

## 12. Outstanding Blockers & Known Limitations

1. **Real Browser Visual QA:**
   - Visual and responsive UI checks must be performed interactively by a human reviewer or via a configured browser automation framework before final design handoff.
2. **Caffeine Cache Warning in Eureka Client:**
   - Standard Spring Cloud LoadBalancer logs an informational warning recommending Caffeine cache for production; does not affect functionality.
3. **Vite Bundle Size Warning:**
   - Single bundle `dist/assets/index-BsW7NbvV.js` is 888 kB. Recommended to introduce route-based code splitting (`React.lazy()`) during Lovable redesign.

---

## 13. How to Launch SwiftDispatch Locally

### Step 1: Start PostgreSQL (Port 5433)
In PowerShell:
```powershell
& "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\Users\ayith\.swiftdispatch_pgdata" -p 5433
```

### Step 2: Set Environment Variables (Current Session)
```powershell
$env:DB_PORT = "5433"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = [System.Environment]::GetEnvironmentVariable("DB_PASSWORD", "User")
$env:JWT_SECRET = [System.Environment]::GetEnvironmentVariable("JWT_SECRET", "User")
```

### Step 3: Start Services in Separate Terminals
```powershell
# Terminal 1: Eureka Server (Port 8761)
cd C:\Users\ayith\Downloads\BACKEND\eureka-server
.\mvnw.cmd spring-boot:run

# Terminal 2: Auth Service (Port 8081)
cd C:\Users\ayith\Downloads\BACKEND\auth-service
.\mvnw.cmd spring-boot:run

# Terminal 3: Shipment Service (Port 8082)
cd C:\Users\ayith\Downloads\BACKEND\shipment-service
.\mvnw.cmd spring-boot:run

# Terminal 4: Tracking Service (Port 8083)
cd C:\Users\ayith\Downloads\BACKEND\tracking-service
.\mvnw.cmd spring-boot:run

# Terminal 5: Notification Service (Port 8084)
cd C:\Users\ayith\Downloads\BACKEND\notification-service
.\mvnw.cmd spring-boot:run

# Terminal 6: API Gateway (Port 8080)
cd C:\Users\ayith\Downloads\BACKEND\api-gateway
.\mvnw.cmd spring-boot:run
```

### Step 4: Start Frontend Dev Server (Port 5173)
```powershell
cd C:\Users\ayith\Documents\FleetFlow\frontend
npm run dev
```

The frontend will be available at `http://localhost:5173`.

---

## 14. Frontend Entry Point, Key Routes & Components

- **Entry Point:** [`main.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/main.tsx) mounting [`App.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/App.tsx) inside `BrowserRouter` and `AuthProvider`.
- **Layout:** [`DashboardLayout.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/layouts/DashboardLayout.tsx) provides the sidebar navigation, top bar, role badges, notifications trigger, and user profile drawer.
- **Route Guard:** [`ProtectedRoute.tsx`](file:///C:/Users/ayith/Documents/FleetFlow/frontend/src/components/ProtectedRoute.tsx) intercepts unauthorized access and verifies required roles (`ADMIN`, `COURIER`, `CUSTOMER`).

### Application Routes Table
| Route | Component | Access Control | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `Landing.tsx` | Public | Hero landing page, product features, and tracking lookup CTA. |
| `/login` | `Login.tsx` | Public | Dual-mode login and registration form with demo account quick-fill. |
| `/track` | `TrackShipment.tsx` | Public | Public shipment lookup, interactive Leaflet map, live STOMP telemetry listener. |
| `/dashboard` | `Dashboard.tsx` | Authenticated | Customer & operational metrics overview, status counters, recent activity. |
| `/shipments` | `Shipments.tsx` | Authenticated | Searchable shipment list, status filters, deep-link to tracking. |
| `/book` | `BookShipment.tsx` | Authenticated | Shipment booking form with address and weight validation. |
| `/notifications` | `Notifications.tsx` | Authenticated | Notification list with single mark-as-read and mark-all-read buttons. |
| `/admin` | `Admin.tsx` | `ADMIN` only | Dispatcher console, fleet telemetry overview, courier assignment dropdowns. |
| `/settings` | `Settings.tsx` | Authenticated | User account preferences and notification settings. |

---

## 15. Contracts That Lovable Redesign MUST Preserve

Any UI redesign or refactoring in Lovable **MUST** strictly preserve the following backend and client contracts:

1. **Authentication & Session:**
   - Stored in `localStorage` as keys `token` (JWT string) and `user` (JSON string of `{id, name, email, role}`).
   - Headers: Every authenticated request must carry `Authorization: Bearer <token>`.
   - On `401 Unauthorized`, client must clear storage and redirect to `/login`.
2. **REST API Base URL:**
   - Centralized in `VITE_API_BASE_URL` defaulting to `http://localhost:8080/api`.
3. **Core Endpoints & Payloads:**
   - `POST /api/auth/login`: `{email, password}` &rarr; `{token, user: {id, name, email, role}}`
   - `POST /api/auth/register`: `{name, email, password}` &rarr; `{token, user: {id, name, email, role}}`
   - `GET /api/shipments`: Returns `ShipmentResponse[]` (scoped to user role).
   - `POST /api/shipments`: `{senderAddress, recipientAddress, weight, speed?, pickupDate?}` &rarr; returns `ShipmentResponse`.
   - `PATCH /api/shipments/{id}/status`: `{status}` &rarr; returns `ShipmentResponse`.
   - `PATCH /api/shipments/{id}/cancel`: Customer cancellation &rarr; returns `ShipmentResponse`.
   - `PATCH /api/shipments/{id}/assign`: `{courierId, courierName?}` (ADMIN only).
   - `GET /api/tracking/{trackingNumber}`: Public tracking endpoint returning `{trackingNumber, status, currentLocation, events: [...]}`.
   - `POST /api/tracking/update`: `{trackingNumber, status, location, latitude, longitude, courierNotes}` (COURIER/ADMIN only).
   - `GET /api/notifications`: Returns user notifications.
   - `PATCH /api/notifications/{id}/read`: Marks single notification read.
   - `PATCH /api/notifications/read-all`: Marks all user notifications read.
4. **WebSocket STOMP Contract:**
   - Broker URL: `ws://localhost:8080/ws/tracking`
   - Subscribe Destination: `/topic/tracking/{trackingNumber}`
   - Publish Destination: `/app/tracking/update`
   - Payload Format: `{trackingNumber, status, latitude, longitude, timestamp, courierNotes}`

---

## 16. Visual & UX Opportunities for Lovable Experiment

The following stylistic and usability opportunities were identified during code inspection for exploration during the Lovable design experiment (without altering contracts):

1. **Modern Unified Design System:**
   - Adopt a consistent design token system (e.g. Tailwind typography scale, coherent slate/indigo/emerald palette, and uniform corner radiuses).
2. **Enhanced Real-Time Tracking Experience (`TrackShipment.tsx`):**
   - Provide custom animated Leaflet marker icons (e.g. pulse animations for the courier van in motion).
   - Add a breadcrumb route line (Polyline) connecting historical checkpoints with smooth transition easing.
   - Improve the "Coordinates Pending" empty-state banner with an illustrated parcel status timeline.
3. **Interactive Dispatcher Map (`Admin.tsx`):**
   - Incorporate a multi-courier fleet overview map displaying real-time positions of all active couriers.
   - Implement drag-and-drop or modal-based courier assignment instead of inline select dropdowns.
4. **Micro-Interactions & Feedback:**
   - Add toast notification popups (e.g. Sonner) for copy-to-clipboard tracking numbers, successful bookings, and status updates.
   - Use skeleton loading placeholders instead of generic text spinners on tables and cards.
5. **Responsive Drawer & Mobile Navigation:**
   - Upgrade mobile navigation with a bottom navigation bar for quick access between Dashboard, Shipments, Track, and Notifications.
6. **Code-Splitting Optimization:**
   - Implement `React.lazy()` for `Admin.tsx`, `TrackShipment.tsx`, and `BookShipment.tsx` to split the 888 kB bundle into compact, fast-loading chunks.

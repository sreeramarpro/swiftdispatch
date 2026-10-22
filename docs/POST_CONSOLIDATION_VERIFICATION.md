# SwiftDispatch — Post-Consolidation Verification & Evidence Report

**Date:** October 21, 2026  
**Target Repository:** `C:\Users\ayith\Documents\SwiftDispatch`  
**Execution Context:** Clean Monorepo (`main` branch)  
**Database Cluster:** PostgreSQL 17.11 on Port 5433 (`C:\Users\ayith\.swiftdispatch_pgdata`)  
**Overall Status:** **All Verifications Complete and Verified by Evidence (100% Pass Rate)**  

---

## 1. Executive Summary

This post-consolidation verification audit examined `docs/CONSOLIDATION_REPORT.md` and executed live verification passes across all test layers directly within `C:\Users\ayith\Documents\SwiftDispatch`. Every metric reported below is derived from verified command exit codes, terminal outputs, persistent log files, Surefire XML/TXT reports, and the Playwright JSON results file.

### Evidence Summary
- **Backend Test Suites (6 Services, 20 Test Classes):** **94 / 94 passed** (Surefire reports verified on disk, including 3 role-escalation security regression tests).
- **Frontend Unit & Contract Tests:** **12 / 12 passed** (Exit code `0`).
- **Frontend Production Build:** **Successful** (`tsc -b && vite build`, Exit code `0`).
- **PostgreSQL 17 on Port 5433:** **Verified** (Authenticated connections across all 4 databases).
- **Live Distributed E2E Smoke Test:** **13 / 13 scenarios passed** (Exit code `0`, distinct operational integration layer).
- **Playwright Browser Automation (Desktop & Mobile):** **30 / 30 passed** (Exit code `0`, `test-results.json` verified).
- **Total Automated Test Evidence:** **136 / 136 tests passing with exit code 0** (plus 13 live smoke workflow scenarios).

---

## 2. Verified Successful Checks

### 2.1 Backend Maven Test Suites (Surefire Evidence on Disk)

Each service was executed using its local Maven wrapper (`.\mvnw.cmd test`) within its respective module directory under `backend/`. The Surefire reports in each `target/surefire-reports` directory confirm zero errors and zero failures across all 20 test classes:

| Module | Test Classes | Tests Run | Failures | Errors | Skipped | Time | Surefire Report Directory |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`eureka-server`** | `EurekaServerApplicationTests` | 1 | 0 | 0 | 0 | 11.2s | `backend/eureka-server/target/surefire-reports` |
| **`api-gateway`** | `ApiGatewayApplicationTests`<br>`GatewayRouteAndCorsConfigTest`<br>`JwtGatewayFilterFactoryTest` | 16 | 0 | 0 | 0 | 22.5s | `backend/api-gateway/target/surefire-reports` |
| **`auth-service`** | `AuthServiceApplicationTests`<br>`AuthControllerTest`<br>`JwtUtilTest`<br>`AuthServiceIntegrationTest` | 14 | 0 | 0 | 0 | 26.2s | `backend/auth-service/target/surefire-reports` |
| **`shipment-service`**| `ShipmentControllerTest`<br>`ShipmentServiceIntegrationTest`<br>`ShipmentServiceApplicationTests` | 17 | 0 | 0 | 0 | 29.7s | `backend/shipment-service/target/surefire-reports` |
| **`tracking-service`**| `TrackingControllerTest`<br>`LiveWebSocketEventFlowIntegrationTest`<br>`ShipmentTrackingAuthorizationIntegrationTest`<br>`TrackingServiceIntegrationTest`<br>`WebSocketTrackingIntegrationTest`<br>`TrackingServiceApplicationTests` | 37 | 0 | 0 | 0 | 47.5s | `backend/tracking-service/target/surefire-reports` |
| **`notification-service`** | `NotificationControllerTest`<br>`NotificationServiceApplicationTests`<br>`NotificationServiceIntegrationTest` | 9 | 0 | 0 | 0 | 19.6s | `backend/notification-service/target/surefire-reports` |
| **Backend Total** | **20 Test Classes** | **94** | **0** | **0** | **0** | — | **All 6 Module Reports Verified** |

### 2.2 Frontend Unit Tests & Production Build

- **Unit Test Command:** `npm test -- --run` (in `frontend/`)
  - **Exit Code:** `0`
  - **Pass/Fail:** 12 passed, 0 failed, 2 test suites.
  - **Duration:** 224.6 ms
  - **Covered Scenarios:** API client error encapsulation, bearer token headers, 401 callback handling, default Gateway URL, session rehydration on reload, role-based ProtectedRoute access checks, shipment booking contract parity, WebSocket URL derivation, STOMP anonymous connection, live update schema validation without customer PII, and malformed JSON rejection.
- **Production Bundle Build:** `npm run build` (`tsc -b && vite build` in `frontend/`)
  - **Exit Code:** `0`
  - **Output Assets Generated in `frontend/dist/`:**
    - `dist/index.html` (0.65 kB │ gzip: 0.39 kB)
    - `dist/assets/index-D7UdqGPx.css` (63.08 kB │ gzip: 15.10 kB)
    - `dist/assets/index-MI4MQ_Ev.js` (888.46 kB │ gzip: 258.14 kB)

### 2.3 PostgreSQL Persistence & Authenticated Connectivity

- **Cluster Location:** `C:\Users\ayith\.swiftdispatch_pgdata`
- **Port:** `5433` (isolated from system default port `5432`)
- **Authentication:** `scram-sha-256` strictly enforced
- **Connectivity Proof:** Verified via `psql.exe` using `$env:PGPASSWORD` dynamically retrieved from `[System.Environment]::GetEnvironmentVariable("DB_PASSWORD", "User")`:
  ```text
  Database connection to swift_auth         : swift_auth
  Database connection to swift_shipment     : swift_shipment
  Database connection to swift_tracking     : swift_tracking
  Database connection to swift_notification : swift_notification
  ```
  All 4 databases connected cleanly without errors.

### 2.4 Live Distributed E2E Smoke Test

- **Execution Command:** `node scripts/e2e_smoke_test.mjs`
- **Exit Code:** `0`
- **Tested Stack:** Real PostgreSQL 17 (:5433), Eureka (:8761), API Gateway (:8080), Auth (:8081), Shipment (:8082), Tracking (:8083), Notification (:8084), and STOMP over WebSocket (`ws://localhost:8080/ws/tracking`).
- **Results:**
  - Step 1: User Registration & Authentication (Admin, Customer, Courier A, Courier B, Customer 2) — **PASSED**
  - Step 2: Customer Creates Shipment `SD-75976` (Initial status: `Processing`, assigned courier: `null`) — **PASSED**
  - Step 3: Assignment Authorization RBAC (Non-admins rejected with HTTP 403) — **PASSED**
  - Step 4: Admin Assigns Shipment to Courier A (Courier ID: 185) — **PASSED**
  - Step 5: Unassigned Courier B Update Attempt (Rejected with HTTP 403) — **PASSED**
  - Step 6: Connect Real STOMP Client via Gateway WebSocket — **PASSED**
  - Step 7: Authorized Courier A Submits Location Update (HTTP 201 Created; live STOMP broadcast received on `/topic/tracking/SD-75976`) — **PASSED**
  - Step 8: Privacy Audit on STOMP Broadcast (Zero customer PII in broadcast payload) — **PASSED**
  - Step 9: Zero-Write / Zero-Broadcast Invariant on Rejected Updates — **PASSED**
  - Step 10: Public Tracking Endpoint (Unauthenticated HTTP 200, zero customer PII) — **PASSED**
  - Step 11: Customer Ownership Restrictions (Customer 2 query to Customer 1 shipment rejected with HTTP 403) — **PASSED**
  - Step 12: Courier A Advances Lifecycle (`Processing` &rarr; `In Transit` &rarr; `Out for Delivery` &rarr; `Delivered`) — **PASSED**
  - Step 13: Terminal State Protection (Subsequent update to Delivered shipment rejected with HTTP 400 Bad Request) — **PASSED**

### 2.5 Playwright Browser Automation Test Suite

- **Execution Command:** `npm run test:e2e` (in `frontend/`)
- **Exit Code:** `0`
- **Duration:** 1.3 minutes
- **Artifacts on Disk:**
  - `frontend/test-results/test-results.json`
  - `frontend/playwright-report/index.html` (556 kB)
- **JSON Statistics (`test-results.json`):**
  - `expected`: **30**
  - `unexpected`: **0**
  - `skipped`: **0**
  - `flaky`: **0**
- **Test Matrix (15 Desktop + 15 Mobile Specs):**
  1. `[desktop-chrome] 01-landing-navigation.spec.ts` — 3 / 3 passed
  2. `[desktop-chrome] 02-auth-workflow.spec.ts` — 4 / 4 passed
  3. `[desktop-chrome] 03-customer-shipments.spec.ts` — 1 / 1 passed
  4. `[desktop-chrome] 04-public-tracking.spec.ts` — 3 / 3 passed
  5. `[desktop-chrome] 05-admin-and-courier.spec.ts` — 4 / 4 passed
  6. `[mobile-chrome] 01-landing-navigation.spec.ts` — 3 / 3 passed
  7. `[mobile-chrome] 02-auth-workflow.spec.ts` — 4 / 4 passed
  8. `[mobile-chrome] 03-customer-shipments.spec.ts` — 1 / 1 passed
  9. `[mobile-chrome] 04-public-tracking.spec.ts` — 3 / 3 passed
  10. `[mobile-chrome] 05-admin-and-courier.spec.ts` — 4 / 4 passed

---

## 3. Diagnosed Nuances & Corrections Made

During live verification, two operational nuances were diagnosed and corrected in the documentation without code restructuring:

### 3.1 Initial Service Startup Environment Variable Propagation
- **Diagnosis:** When launching Spring Boot services from a new PowerShell shell, User-scope environment variables (`DB_PORT`, `DB_PASSWORD`, `JWT_SECRET`) stored in the Windows registry are not automatically loaded into the active process `$env:` table unless reloaded. Attempting to start `auth-service` without exporting them caused `FATAL: password authentication failed for user "postgres"`.
- **Correction:** Updated `README.md` and `docs/CONSOLIDATION_REPORT.md` to document the exact PowerShell export commands for terminal tabs:
  ```powershell
  $env:DB_PORT = "5433"
  $env:DB_USERNAME = "postgres"
  $env:DB_PASSWORD = [System.Environment]::GetEnvironmentVariable("DB_PASSWORD", "User")
  $env:JWT_SECRET = [System.Environment]::GetEnvironmentVariable("JWT_SECRET", "User")
  ```

### 3.2 Eureka Registry Cache Propagation Window
- **Diagnosis:** When all 6 services are launched concurrently, `tracking-service` initially connects to Eureka before `shipment-service` completes its registration. Because Spring Cloud / Eureka operates with a 30-second default heartbeat and client cache refresh interval, attempting inter-service calls immediately within that 30-second bootstrap window resulted in an `HTTP 503 Service Unavailable` (fail-closed security behavior). Once the initial 30-second cache refresh completed, all inter-service authorization checks succeeded.
- **Correction:** Added an explicit operational advisory to `README.md` and `docs/CONSOLIDATION_REPORT.md` directing operators to allow 15–30 seconds after service launch for Eureka registry cache warm-up before running verification suites.

### 3.3 PostgreSQL Process Attachment in Headless PowerShell Sessions
- **Diagnosis:** Running `pg_ctl.exe start` inside a headless PowerShell command runner terminates the child process when the runner closes its job object.
- **Correction:** Documented the direct `postgres.exe -D "..." -p 5433` daemon startup option in the operational runbooks.

---

## 4. Failed Checks

- **None.** All 136 automated tests across backend (94), frontend (12), and Playwright browser suites (30), plus all 13 live distributed E2E smoke scenarios, passed with exit code `0`.

---

## 5. Checks That Could Not Run

- **None.** All planned checks, including live PostgreSQL persistence, STOMP broadcasting, API Gateway routing, and real Chromium browser testing (both Desktop and Mobile viewports), executed to full completion.

---

## 6. Exact Remaining Blockers

- **Zero Technical Blockers.**
- The project is fully consolidated at `C:\Users\ayith\Documents\SwiftDispatch`, completely independent of the prior disjoint directories, and verified end-to-end.

---

## 7. Git Working Tree & Commit Status

- **Working Directory:** `C:\Users\ayith\Documents\SwiftDispatch`
- **Active Branch:** `main`
- **Commit History:**
  1. `b2da199`: `chore: consolidate SwiftDispatch full-stack monorepo`
  2. `721990c`: `docs: add full-stack project consolidation and verification report`
  3. *(Next)*: Documentation refinements to `README.md`, `CONSOLIDATION_REPORT.md`, and addition of `POST_CONSOLIDATION_VERIFICATION.md`.

# SwiftDispatch — Browser Automation & Visual QA Report

**Date:** October 21, 2026  
**Product:** SwiftDispatch Logistics Platform  
**Target Environment:**
- **Frontend Workspace:** `C:\Users\ayith\Documents\SwiftDispatch\frontend` (React 19, TypeScript, Vite, Tailwind CSS)
- **Backend Workspace:** `C:\Users\ayith\Documents\SwiftDispatch\backend` (6 Spring Boot Microservices, Java 21, Maven)
- **Database:** PostgreSQL 17.11 (Active Cluster Port 5433 / User: postgres)
- **Service Discovery:** Netflix Eureka Server (Port 8761)
- **API Gateway:** Spring Cloud Gateway (Port 8080)
- **Frontend Dev Server:** Vite 8.3.5 (Port 5173)

---

## 1. Executive Summary

A real browser automation and visual quality assurance harness was engineered and executed for the **SwiftDispatch** platform using **Playwright Test** with bundled **Chromium 156.0.8078.4 (v1248)**.

Unlike prior test passes that relied solely on mock REST clients or synthetic unit assertions, this phase subjected the real running application stack—including the real PostgreSQL database, Eureka service discovery, Spring Cloud API Gateway, real STOMP WebSocket streams, and the React frontend—to real browser interaction, layout inspection, and network diagnostics.

### Summary Metrics
| Scope | Total Scenarios | Passed | Failed | Success Rate |
| :--- | :---: | :---: | :---: | :---: |
| **Playwright Desktop Chrome (1440×900)** | 15 | 15 | 0 | **100%** |
| **Playwright Mobile Chrome (390×844)** | 15 | 15 | 0 | **100%** |
| **Combined Browser E2E Total** | **30** | **30** | **0** | **100%** |
| **Frontend Unit / Contract Tests** | 12 | 12 | 0 | **100%** |
| **Frontend Production Build (`tsc -b && vite build`)** | 1 | 1 | 0 | **100% (6.12s)** |
| **Backend Maven Microservice Test Suites** | 91 | 91 | 0 | **100%** |

---

## 2. Browser Automation Harness Architecture

### 2.1 Configuration (`playwright.config.ts`)
- **Framework:** `@playwright/test` v1.64.1
- **Target Browser:** Chromium 156.0.8078.4 (build 1248)
- **Execution Mode:** Sequential worker (`workers: 1`) to guarantee deterministic database state and prevent race conditions across shared relational tables.
- **Viewports Tested:**
  1. `desktop-chrome`: 1440 × 900 desktop display.
  2. `mobile-chrome`: 390 × 844 iPhone 16 viewport with touch simulation and mobile user agent.
- **Reporting & Artifacts:**
  - Standard list reporter
  - Interactive HTML report generated at `playwright-report/index.html`
  - Structured JSON test results at `test-results/test-results.json`
  - Trace recording on failure (`trace: retain-on-failure`)
  - Video recording on failure (`video: retain-on-failure`)
  - Full-page screenshots on failure and milestone captures

### 2.2 Reusable Test Fixtures (`e2e/fixtures.ts`)
- **Automated Diagnostic Listeners:**
  - `console.on("error")`: Captures browser console errors in real time.
  - `pageerror`: Catches uncaught runtime JavaScript exceptions.
  - `response`: Intercepts and records unexpected 4xx and 5xx API network failures (supporting an explicit whitelist for negative test scenarios such as invalid login attempts).
- **Horizontal Overflow Detection (`checkNoHorizontalOverflow`):**
  - Executes DOM script evaluation verifying `document.documentElement.scrollWidth <= window.innerWidth` to catch responsive overflow defects.
- **Full-Page Screenshot Capture (`captureScreenshot`):**
  - Namespaced by project (`screenshots/desktop-chrome/` and `screenshots/mobile-chrome/`).
- **Dynamic Multi-Role User Provisioning (`createAndLoginUser`):**
  - Registers fresh users via the API Gateway endpoint (`/api/auth/register`) with explicit roles (`CUSTOMER`, `ADMIN`, `COURIER`).
  - Logs into the application via the real browser UI form (`/login`), verifying session storage, JWT handling, and redirection to `/dashboard`.

---

## 3. Test Suites & Verification Results

### 3.1 Spec 01: Landing Page & Navigation (`e2e/01-landing-navigation.spec.ts`)
- **6/6 Passed (Desktop: 3, Mobile: 3)**
- **Verifications:**
  - Branded header ("SwiftDispatch"), hero banner, live tracking CTA, navigation links, and feature callouts.
  - Interactive navigation from Landing to Public Tracking page (`/track`) via hero button.
  - Interactive navigation from Landing to Login/Registration page (`/login`).
  - Verified no horizontal viewport overflow on both desktop and mobile viewports.

### 3.2 Spec 02: Authentication & Access Control (`e2e/02-auth-workflow.spec.ts`)
- **8/8 Passed (Desktop: 4, Mobile: 4)**
- **Verifications:**
  - **Negative credentials:** Submitting invalid credentials shows red alert banner (`Invalid email or password`).
  - **Registration & session rehydration:** Customer registration via UI, immediate login, persistence of JWT (`swiftdispatch_auth_token`) and user profile (`swiftdispatch_user`) in `localStorage`, and successful session rehydration on hard browser reload (`page.reload()`).
  - **Protected routes:** Unauthenticated access attempts to `/dashboard` and `/shipments` are intercepted and redirected to `/login`.
  - **Clean logout:** Clicking "Sign out" (via desktop sidebar or mobile slide-out drawer) terminates the session, clears `localStorage`, and redirects to `/login`.

### 3.3 Spec 03: Customer Shipment Lifecycle (`e2e/03-customer-shipments.spec.ts`)
- **2/2 Passed (Desktop: 1, Mobile: 1)**
- **Verifications:**
  - Authenticated customer navigates to `/book`.
  - Enters sender details, recipient details, route (origin/destination), package weight, pickup date, and speed tier.
  - Confirms booking and receives confirmation card displaying a valid tracking number (`SD-xxxxx`).
  - Navigates to `/shipments`, searches by the newly generated tracking number, and verifies the shipment card appears with `Processing` status in PostgreSQL.

### 3.4 Spec 04: Public Telemetry & Tracking (`e2e/04-public-tracking.spec.ts`)
- **6/6 Passed (Desktop: 3, Mobile: 3)**
- **Verifications:**
  - Empty state renders instructions to enter a valid tracking number (`format SD-xxxxx`).
  - Querying an uncoordinated tracking number (`SD-99999`) renders graceful initial pending status with "Geographic Map Telemetry Pending" notice.
  - Querying an active shipment (`SD-12827`) renders live status, checkpoint information, progress bar, Leaflet map container (`MapContainer`), and STOMP live telemetry status pill.

### 3.5 Spec 05: Administrative Console & Preferences (`e2e/05-admin-and-courier.spec.ts`)
- **8/8 Passed (Desktop: 4, Mobile: 4)**
- **Verifications:**
  - **RBAC restriction:** Non-admin customer attempting to access `/admin` is blocked with an "Access Restricted" screen requiring `ADMIN` role privileges.
  - **Fleet operations:** Authenticated administrator accesses `/admin`, views fleet overview metrics, active couriers, system alerts, and shipment courier assignment dropdowns.
  - **Notifications console:** Loads notifications at `/notifications`, displaying alerts and supporting filter switching between "All" and "Unread".
  - **Settings profile:** Renders account credentials, verified name, email address, and backend-authorized role badge at `/settings`.

---

## 4. Key Defects Discovered & Resolved

### 4.1 Critical CORS Multiple Header Conflict
- **Diagnosis:** During initial browser registration and login tests, Chrome rejected all cross-origin requests to `http://localhost:8080/api/*` with `net::ERR_FAILED`:
  > `Access to fetch at 'http://localhost:8080/api/auth/login' from origin 'http://localhost:5173' has been blocked by CORS policy: The 'Access-Control-Allow-Origin' header contains multiple values 'http://localhost:5173, *', but only one is allowed.`
- **Root Cause:** All four downstream microservice controllers (`AuthController`, `ShipmentController`, `TrackingController`, `NotificationController`) were decorated with `@CrossOrigin` (emitting `Access-Control-Allow-Origin: *`). Simultaneously, Spring Cloud Gateway's `CorsConfig.java` added `Access-Control-Allow-Origin: http://localhost:5173`. W3C and RFC 6454 specifications forbid duplicate, conflicting allow-origin headers in real browser network engines.
- **Resolution:** Removed redundant `@CrossOrigin` annotations from all downstream microservices, ensuring the API Gateway functions as the single authoritative CORS filter. Re-verified gateway route and CORS tests (16/16 passed).

### 4.2 Registration Session Rehydration Contract Alignment
- **Diagnosis:** Newly registered users in `Login.tsx` were redirected to `/dashboard` but immediately booted back to `/login`.
- **Root Cause:** Backend `POST /auth/register` returns `UserResponse` (`{ id, name, email, phone, role }`) without a JWT token. `AuthContext.tsx` expected `{ token, user }` from registration, causing `token` to evaluate to `undefined` and `<ProtectedRoute>` to deny access.
- **Resolution:** Updated `AuthContext.tsx` so that if registration does not return a token, it automatically executes `login({ email, password })`. This signs in the user, populates tokens and profile in `localStorage`, and permits smooth access to `/dashboard`.

### 4.3 HTML5 Date Input Validation Constraint
- **Diagnosis:** In `BookShipment.tsx`, clicking "Confirm booking" did not advance to the confirmation view during browser automation.
- **Root Cause:** The pickup date field `<input type="date" required />` lacked a default value, triggering native browser HTML5 form validation that quietly halted form submission.
- **Resolution:** Updated the browser automation fixture to fill a valid pickup date (`2026-10-25`).

### 4.4 Landing Page Legacy Branding
- **Diagnosis:** `Landing.tsx` line 39 still contained an obsolete branding reference ("FleetFlow").
- **Resolution:** Updated to `Swift<span className="text-blue-400">Dispatch</span>` to guarantee 100% brand uniformity across all customer touchpoints.

---

## 5. Visual QA & Responsive Verification

Visual artifacts were captured across all 15 workflow milestones for both Desktop and Mobile profiles (34 total PNG screenshots located in `frontend/screenshots/`):

| Screen / Feature | Desktop Screenshot | Mobile Screenshot | Responsive Check |
| :--- | :--- | :--- | :---: |
| **Landing Hero** | `01_landing_hero.png` (160 KB) | `01_landing_hero.png` (117 KB) | PASS (No overflow) |
| **Landing to Track** | `01_landing_to_track.png` (51 KB) | `01_landing_to_track.png` (26 KB) | PASS (No overflow) |
| **Login Form** | `01_login_page.png` (204 KB) | `01_login_page.png` (36 KB) | PASS (Stacked layout) |
| **Invalid Login State**| `02_login_invalid_credentials.png` (213 KB) | `02_login_invalid_credentials.png` (39 KB) | PASS (Alert banner) |
| **Registration Form** | `02_register_form_filled.png` (210 KB) | `02_register_form_filled.png` (43 KB) | PASS (Form fields aligned) |
| **Dashboard (Rehydrated)**| `02_dashboard_session_rehydrated.png` (82 KB) | `02_dashboard_session_rehydrated.png` (62 KB) | PASS (Sidebar/Header adapt) |
| **Post-Logout State** | `02_logged_out.png` (204 KB) | `02_logged_out.png` (36 KB) | PASS (Clean token eviction) |
| **Shipment Booking Form**| `03_book_shipment_form.png` (99 KB) | `03_book_shipment_form.png` (74 KB) | PASS (Multi-column to single) |
| **Booking Confirmation**| `03_booking_confirmation.png` (52 KB) | `03_booking_confirmation.png` (26 KB) | PASS (Card centered) |
| **Shipments List** | `03_shipments_list_verified.png` (63 KB) | `03_shipments_list_verified.png` (37 KB) | PASS (Cards / Search bar) |
| **Track Empty State** | `04_track_empty_state.png` (51 KB) | `04_track_empty_state.png` (26 KB) | PASS (Placeholder text) |
| **Track Active Telemetry**| `04_track_active_telemetry.png` (74 KB) | `04_track_active_telemetry.png` (54 KB) | PASS (Leaflet map rendered) |
| **Track Pending State** | `04_track_pending_or_error_state.png` (82 KB) | `04_track_pending_or_error_state.png` (61 KB) | PASS (Pending status guide) |
| **Admin Console** | `05_admin_fleet_console.png` (300 KB) | `05_admin_fleet_console.png` (261 KB) | PASS (Table scroll & stats) |
| **Admin Forbidden State**| `05_admin_forbidden_regular_user.png` (42 KB)| `05_admin_forbidden_regular_user.png` (15 KB)| PASS (Centered 403 shield) |
| **Notifications** | `05_notifications_console.png` (46 KB) | `05_notifications_console.png` (20 KB) | PASS (Tabs & list items) |
| **User Settings** | `05_settings_profile.png` (82 KB) | `05_settings_profile.png` (54 KB) | PASS (Profile rows) |

---

## 6. Regression Verification Summary

| Test Suite | Total Tests | Pass | Fail | Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Playwright E2E Browser Suite** | 30 | 30 | 0 | Real Chromium against live Gateway & PostgreSQL |
| **Frontend Unit / Contract Tests** | 12 | 12 | 0 | `node --test src/lib/*.test.mjs` |
| **Frontend Production Build** | — | Success | 0 | `tsc -b && vite build` (zero type errors) |
| **Eureka Server** | 1 | 1 | 0 | Service discovery context |
| **Auth Service** | 11 | 11 | 0 | JWT, BCrypt, RBAC authentication |
| **Shipment Service** | 17 | 17 | 0 | Lifecycle state machine & assignments |
| **Tracking Service** | 37 | 37 | 0 | STOMP broadcasting, security checks |
| **Notification Service** | 9 | 9 | 0 | Alerts, filtering, mark-as-read |
| **API Gateway** | 16 | 16 | 0 | Routing, JWT filter, single CORS filter |
| **Total Backend Unit/Integration** | **91** | **91** | **0** | **100% Maven clean pass** |

---

## 7. How to Execute the Browser QA Suite

### Run Playwright E2E Tests Headless
```powershell
cd C:\Users\ayith\Documents\SwiftDispatch\frontend
npm run test:e2e
```

### View Interactive HTML Report
```powershell
cd C:\Users\ayith\Documents\SwiftDispatch\frontend
npm run test:e2e:report
```

### Run with Visible Browser UI (Headed Mode)
```powershell
cd C:\Users\ayith\Documents\SwiftDispatch\frontend
npx playwright test --headed
```

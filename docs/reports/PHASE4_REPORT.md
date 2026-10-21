# SwiftDispatch / FleetFlow — Phase 4 Completion Report: Frontend-to-Backend Integration

**Date:** 2026-10-21  
**Project:** SwiftDispatch Logistics (Frontend Branded as `FleetFlow`)  
**Status:** Successfully Completed & Verified  

---

## 1. Executive Summary

Phase 4 connected the React 19 / TypeScript frontend application (`FleetFlow`) to the Spring Boot microservices ecosystem via the Spring Cloud API Gateway. Prior to this phase, the frontend operated with entirely mock data stores, simulated delays, hardcoded user credentials, and no network traffic hitting the API Gateway.

In this phase:
1. Reconciled and validated all frontend types and DTO mappings against backend controllers and [`API_CONTRACTS.md`](file:///c:/Users/ayith/Downloads/BACKEND/API_CONTRACTS.md).
2. Built a resilient shared API client using native `fetch`, configurable base URLs, timeout controls, automatic JWT header injection, and safe 401 session expiration handling without redirect loops.
3. Implemented a persistent authentication and session management layer (`AuthContext`, `useAuth`, `ProtectedRoute`) with login, registration, and logout flows.
4. Connected live shipment booking, shipment listing, and dashboard metrics to `shipment-service` via `/api/shipments`.
5. Connected public shipment tracking to `tracking-service` via `/api/tracking/{trackingNumber}`, enabling unauthenticated tracking lookups, Leaflet map coordinate resolution, and graceful fallbacks for checkpoints lacking GPS coordinates.
6. Connected notification listing and mark-as-read operations to `notification-service` via `/api/notifications`, including live badge counts in the sidebar and top navigation bar.
7. Handled administrative and fleet operations honestly: protected `/admin` with role-based guards, connected live administrative shipment statistics, and clearly labeled simulated fleet courier telemetry with an explicit system status banner.
8. Verified both frontend and backend suites:
   - Frontend production build (`npm run build`): **PASS (0 TypeScript errors)**.
   - Frontend unit test suite (`npm test`): **4/4 PASS**.
   - Backend microservices test suites: **40/40 PASS across all 6 services**.

---

## 2. Verified Contract Checklist

| Domain | Gateway Endpoint | Method | Auth Required? | Request Payload | Response Shape | Status Codes |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| **Auth: Register** | `/api/auth/register` | `POST` | No | `{ name, email, password }` | `{ token, user: { id, name, email, role } }` | `201`, `400`, `409` |
| **Auth: Login** | `/api/auth/login` | `POST` | No | `{ email, password }` | `{ token, user: { id, name, email, role } }` | `200`, `400`, `401` |
| **Shipments: List** | `/api/shipments` | `GET` | Yes (`Bearer <token>`) | None | `List<ShipmentResponse>` | `200`, `401` |
| **Shipments: Create** | `/api/shipments` | `POST` | Yes (`Bearer <token>`) | `{ senderName, senderAddress, recipientName, recipientAddress, weight, speed, pickupDate }` | `ShipmentResponse` | `201`, `400`, `401` |
| **Shipments: Detail** | `/api/shipments/{id}` | `GET` | Yes (`Bearer <token>`) | None | `ShipmentResponse` | `200`, `401`, `403`, `404` |
| **Shipments: By Tracking** | `/api/shipments/by-tracking/{trackingNumber}` | `GET` | Yes (`Bearer <token>`) | None | `ShipmentResponse` | `200`, `401`, `403`, `404` |
| **Shipments: Status Update** | `/api/shipments/{id}/status` | `PATCH` | Yes (`COURIER`/`ADMIN`/`CUSTOMER`) | `{ status }` | `ShipmentResponse` | `200`, `400`, `401`, `403`, `404` |
| **Tracking: Public Query** | `/api/tracking/{trackingNumber}` | `GET` | **No** (Publicly allowed) | None | `PublicTrackingResponse` | `200`, `404` |
| **Tracking: Courier Update** | `/api/tracking/update` | `POST` | Yes (`COURIER`/`ADMIN`) | `{ trackingNumber, status, location }` | `TrackingEventResponse` | `201`, `400`, `401`, `403` |
| **Notifications: List** | `/api/notifications` | `GET` | Yes (`Bearer <token>`) | None | `List<NotificationResponse>` | `200`, `401` |
| **Notifications: Mark Read** | `/api/notifications/{id}/read` | `PATCH` | Yes (`Bearer <token>`) | None | `MarkReadResponse` | `200`, `401`, `403`, `404` |
| **Notifications: Mark All Read** | `/api/notifications/read-all` | `PATCH` | Yes (`Bearer <token>`) | None | `MarkReadResponse` | `200`, `401` |

---

## 3. Reusable API Client Architecture

A centralized HTTP client was implemented in [`frontend/src/lib/apiClient.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/apiClient.ts):
- **Base URL Configuration:** Configured via Vite environment variable `VITE_API_BASE_URL` with fallback to `http://localhost:8080/api` for local development.
- **Header Management:** Automatically injects `Accept: application/json`, `Content-Type: application/json` (for request bodies), and `Authorization: Bearer <token>` when a token exists.
- **Timeout Management:** Built with `AbortController` defaulting to a 15-second timeout window.
- **Error Normalization:** Parses RFC 7807 structured error responses returned by the backend `GlobalExceptionHandler` (`status`, `error`, `message`, `timestamp`). Throws typed `ApiClientError`.
- **401 Unauthorized Interceptor:** Triggers a registered unauthorized callback to clear expired sessions without causing cyclic page redirects or swallowing errors.
- **Privacy & Security:** Sensitive credentials (passwords, JWT payloads, customer PII) are strictly omitted from client logging.

---

## 4. Authentication, Session Context, and Route Security

### 4.1 Implementation
- **Context & Hook:** Implemented [`AuthContext.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/context/AuthContext.tsx) and `useAuth()` providing `user`, `token`, `isAuthenticated`, `isLoading`, `login`, `register`, and `logout`.
- **Persistence:** Authenticated session tokens and verified user profiles are saved to `localStorage` (`fleetflow_auth_token` and `fleetflow_user`) and rehydrated on page reload.
- **Route Guards:** Created [`ProtectedRoute.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/components/ProtectedRoute.tsx) wrapping authenticated routes in [`App.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/App.tsx):
  - Unauthenticated visits to `/dashboard`, `/shipments`, `/book`, `/notifications`, `/admin`, or `/settings` redirect to `/login` with return location state.
  - Public tracking (`/track`) remains accessible to everyone (authenticated or unauthenticated).
  - Role-restricted routes (e.g. `/admin`) verify `user.role === 'ADMIN'`. Non-admins receive an explicit access restricted warning.
- **Logout Flow:** Clears browser storage, resets memory state, and safely navigates to `/login`.

### 4.2 Browser Token Storage Considerations
Storing JWT access tokens in browser `localStorage` allows session continuity across page reloads without requiring server-side session stickiness. However, `localStorage` is accessible to JavaScript executing in the same origin and is therefore vulnerable to Cross-Site Scripting (XSS). For high-security production deployments, transitioning to `httpOnly`, `Secure`, `SameSite=Strict` cookies issued by the gateway is recommended.

---

## 5. Domain Integrations

### 5.1 Shipments (`BookShipment.tsx`, `Shipments.tsx`, `Dashboard.tsx`)
- **Booking:** Form fields map cleanly to `CreateShipmentRequest` (`senderAddress`, `recipientAddress`, `weight`, `speed`, `pickupDate`). On submission, button is disabled to prevent duplicate orders. Upon server response, the real server-generated tracking number (`SD-xxxxx`) is displayed. If an error occurs, the server error message is shown and no fake tracking number is displayed.
- **Listing & Search:** Real shipments fetched via `GET /api/shipments`. Supports text search (tracking number, addresses, names) and status filtering (`All`, `Processing`, `In Transit`, `Out for Delivery`, `Delivered`, `Cancelled`).
- **Dashboard:** Dynamically aggregates statistics (`active`, `inTransit`, `delivered`, `processing`, `onTimeRate`) directly from live shipment records, alongside a responsive 7-day activity graph and recent shipments list. Empty states guide the user to book their first shipment.

### 5.2 Public Tracking (`TrackShipment.tsx`)
- Queries `GET /api/tracking/{trackingNumber}` without requiring login.
- Displays real event timeline (`events`), status badge, and ETA.
- **Map & Telemetry:** Parses geographic coordinates from event checkpoints or resolves recognized logistics hubs. If valid coordinates exist, the Leaflet map renders the polyline and checkpoint markers. If coordinates are unavailable, a clean fallback panel is displayed ("Geographic Map Telemetry Pending") rather than fabricating artificial routes or simulated coordinates.

### 5.3 Notifications (`Notifications.tsx`, `DashboardLayout.tsx`)
- Fetches real user notifications from `GET /api/notifications`.
- Supports single-item `PATCH /api/notifications/{id}/read` and batch `PATCH /api/notifications/read-all`.
- `DashboardLayout.tsx` periodically checks unread notifications and displays live notification counter badges on the sidebar and desktop top bar.

### 5.4 Admin & Operations Console (`Admin.tsx`)
- Users without the `ADMIN` role are greeted with an explicit role guard.
- When an administrator logs in, the console fetches total live system shipments from `shipment-service`.
- Because fleet telematics and courier vehicle management microservices do not yet exist in the backend, the courier list is explicitly framed with an operational notice indicating that courier activity is simulated for demonstration purposes.

---

## 6. Files Created & Modified

### 6.1 Frontend Files Created
- [`frontend/src/types/api.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/types/api.ts): Reconciled API contracts, request/response DTOs, and error types.
- [`frontend/src/lib/apiClient.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/apiClient.ts): Reusable HTTP client with error parsing, timeout, and token management.
- [`frontend/src/lib/authApi.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/authApi.ts): Login and registration endpoints.
- [`frontend/src/lib/trackingApi.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/trackingApi.ts): Public tracking and courier telemetry update endpoints.
- [`frontend/src/context/AuthContext.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/context/AuthContext.tsx): Session management, rehydration, and token lifecycle.
- [`frontend/src/components/ProtectedRoute.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/components/ProtectedRoute.tsx): Route security wrapper.
- [`frontend/.env.example`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/.env.example): Environment variable documentation (`VITE_API_BASE_URL`).
- [`frontend/.env`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/.env): Local development environment configuration.
- [`frontend/src/lib/apiClient.test.mjs`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/apiClient.test.mjs): Native unit test suite for API client error handling and token formatting.

### 6.2 Frontend Files Modified
- [`frontend/src/App.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/App.tsx): Added `AuthProvider` and wrapped private views in `ProtectedRoute`.
- [`frontend/src/layouts/DashboardLayout.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/layouts/DashboardLayout.tsx): Wired real user identity, sign out action, and unread notification badge counter.
- [`frontend/src/lib/shipmentApi.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/shipmentApi.ts): Replaced mock arrays with live gateway calls.
- [`frontend/src/lib/notificationApi.ts`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/lib/notificationApi.ts): Replaced mock arrays with live gateway calls.
- [`frontend/src/pages/Login.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Login.tsx): Added live authentication, registration toggle, error display, and demo filler.
- [`frontend/src/pages/Dashboard.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Dashboard.tsx): Replaced mock shipments with live API fetch and dynamic stats.
- [`frontend/src/pages/Shipments.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Shipments.tsx): Connected live shipment listing, search, and status filters.
- [`frontend/src/pages/BookShipment.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/BookShipment.tsx): Connected live booking submission and real tracking number display.
- [`frontend/src/pages/TrackShipment.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/TrackShipment.tsx): Connected public tracking endpoint and coordinate resolution.
- [`frontend/src/pages/Notifications.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Notifications.tsx): Connected live notifications and mark-as-read actions.
- [`frontend/src/pages/Admin.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Admin.tsx): Added role guard and live system shipment statistics.
- [`frontend/src/pages/Settings.tsx`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/src/pages/Settings.tsx): Displayed authenticated user details and sign out action.
- [`frontend/package.json`](file:///c:/Users/ayith/Documents/FleetFlow/frontend/package.json): Added `test` script (`node --test src/lib/*.test.mjs`).

### 6.3 Backend Files Modified
- [`api-gateway/src/main/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactory.java`](file:///c:/Users/ayith/Downloads/BACKEND/api-gateway/src/main/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactory.java): Permitted unauthenticated `GET /api/tracking/**` requests for public tracking lookups while continuing to strip forged client headers.
- [`api-gateway/src/test/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactoryTest.java`](file:///c:/Users/ayith/Downloads/BACKEND/api-gateway/src/test/java/com/swiftdispatch/gateway/security/JwtGatewayFilterFactoryTest.java): Added test coverage for public tracking pass-through and protected update rejection.

---

## 7. Build and Test Verification Results

### 7.1 Frontend Build & Test Verification
Commands executed in `C:\Users\ayith\Documents\FleetFlow\frontend`:
1. Production Build:
   ```powershell
   npm run build
   ```
   Output:
   ```
   > frontend@0.0.0 build
   > tsc -b && vite build

   vite v8.3.0 building client environment for production...
   transforming...
   ✓ 2509 modules transformed.
   rendering chunks...
   computing gzip size...
   dist/index.html                   0.45 kB │ gzip:   0.29 kB
   dist/assets/index-D0zh05aq.css   61.41 kB │ gzip:  14.81 kB
   dist/assets/index-Q-_xkXdn.js   859.06 kB │ gzip: 250.60 kB
   ✓ built in 1.50s
   ```
   Status: **PASS (0 TypeScript or build errors)**.

2. Unit Test Suite:
   ```powershell
   npm test
   ```
   Output:
   ```
   > frontend@0.0.0 test
   > node --test src/lib/*.test.mjs

   ▶ Frontend API Client and Contract Tests
     ✔ ApiClientError encapsulates HTTP status, error title, and message (1.7984ms)
     ✔ Bearer token is correctly formatted for Authorization header (47.1191ms)
     ✔ Unauthorized 401 callback is triggered when unauthorized response received (0.357ms)
     ✔ Default API Gateway URL is http://localhost:8080/api (0.4537ms)
   ✔ Frontend API Client and Contract Tests (52.3379ms)
   ℹ tests 4
   ℹ suites 1
   ℹ pass 4
   ℹ fail 0
   ```
   Status: **PASS (100%)**.

### 7.2 Backend Test Verification (All 6 Services)
Command executed:
```powershell
mvnw.cmd test -Dtest="*Test, *Tests"
```
Results by service:
| Microservice | Tests Run | Failures | Errors | Skipped | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **eureka-server** | 1 | 0 | 0 | 0 | **PASS** |
| **api-gateway** | 11 | 0 | 0 | 0 | **PASS** |
| **auth-service** | 8 | 0 | 0 | 0 | **PASS** |
| **shipment-service** | 7 | 0 | 0 | 0 | **PASS** |
| **notification-service** | 7 | 0 | 0 | 0 | **PASS** |
| **tracking-service** | 6 | 0 | 0 | 0 | **PASS** |
| **Total** | **40** | **0** | **0** | **0** | **PASS (100%)** |

---

## 8. Runtime Environment & Deployment Guide

To run the complete platform end-to-end with live persistence:

1. **Prerequisites:**
   - PostgreSQL running on `localhost:5432` with databases `auth_db`, `shipment_db`, `tracking_db`, `notification_db`.
   - Node.js (v20+) and Adoptium OpenJDK 21.

2. **Backend Startup Order:**
   - Eureka Discovery Server (`eureka-server`): `PORT=8761 .\mvnw.cmd spring-boot:run`
   - API Gateway (`api-gateway`): `PORT=8080 JWT_SECRET=<key> .\mvnw.cmd spring-boot:run`
   - Authentication Service (`auth-service`): `PORT=8081 DB_URL=... JWT_SECRET=<key> .\mvnw.cmd spring-boot:run`
   - Shipment Service (`shipment-service`): `PORT=8082 DB_URL=... JWT_SECRET=<key> .\mvnw.cmd spring-boot:run`
   - Tracking Service (`tracking-service`): `PORT=8083 DB_URL=... JWT_SECRET=<key> .\mvnw.cmd spring-boot:run`
   - Notification Service (`notification-service`): `PORT=8084 DB_URL=... JWT_SECRET=<key> .\mvnw.cmd spring-boot:run`

3. **Frontend Startup:**
   ```powershell
   cd C:\Users\ayith\Documents\FleetFlow\frontend
   npm run dev
   ```
   Open `http://localhost:5173` in a browser.

---

*Report prepared by Lead Software Architect & Senior Full-Stack Engineer.*

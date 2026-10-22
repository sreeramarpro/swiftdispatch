# SwiftDispatch — Route-Based Pricing & Shipment Validation Report

**Date:** October 22, 2026  
**Target Repository:** `C:\Users\ayith\Documents\SwiftDispatch`  
**Execution Environment:** Windows 11 (AMD64), Temurin Java 21.0.12.1, Maven 3.9.16, Node.js v24.21.0, npm 11.19.0, PostgreSQL 17 on Port 5433

---

## Executive Summary

We have audited, engineered, and verified dynamic route-based pricing, road-distance calculations, strict pickup-date validation, and robust date display across both backend microservices and the React 19 frontend of the SwiftDispatch platform.

All changes strictly adhere to existing microservice boundaries, authentication rules, role-based access control (RBAC), and live STOMP tracking streams without regression.

---

## 1. Audit Findings & Root Causes (Phase 1)

| Area | Prior Implementation | Root Cause & Security/Functional Impact | Resolution |
| :--- | :--- | :--- | :--- |
| **Route Distance** | Hardcoded or straight-line calculations; no road distances computed anywhere on backend. | Backend lacked coordinate resolution and road routing engine. Distance was absent from entities and DTOs. | Integrated `GeocodingService` and road-route engine (`OsrmRoutingService` with deterministic `MockRoutingService` fallback). Road distance is authoritative. |
| **Pricing Calculation** | Client-side only `(120 + weight * 28) * multiplier`; completely ignored distance; never sent to or persisted by backend. | Shipment entity had no price or fare breakdown fields. Backend generated no pricing quote. | Added `PricingService`, configurable pricing rules (`v1.0`), dedicated `POST /shipments/quote` endpoint, and persisted `finalPrice`, `routeDistanceKm`, `pricingVersion`, and `fareBreakdown`. Client prices are strictly ignored. |
| **Pickup Date Validation** | `pickupDate` was stored as arbitrary unvalidated String; no range or format validation. | Users could select and submit past dates or invalid formats, leading to invalid logistics scheduling. | Added strict `ISO_LOCAL_DATE` validation enforced against business timezone (`Asia/Kolkata`). Past dates return `400 Bad Request`. Frontend adds `min={today}` attribute and inline error warnings. |
| **`Invalid Date` Display** | Relative ETA string (e.g. `"In 3 days, 11:00 AM"`) was passed to `new Date()`. | Modern JavaScript `new Date("In 3 days...")` yields an `Invalid Date` object (`NaN` timestamp) which does not throw an error, producing `"Invalid Date"` in UI. | Refactored `formatTimestamp` across `Shipments.tsx` and `TrackShipment.tsx` to detect `isNaN(d.getTime())` and preserve relative human-readable strings cleanly. |
| **Tracking Location & ETA** | `TrackShipment.tsx` showed `"Location Pending"` and `"Calculating..."`. | Property mismatch (`currentLocation` vs `location`) and missing `eta` in `PublicTrackingResponse`. | Added alias getter `getCurrentLocation()` and `eta` property in `PublicTrackingResponse.java`, plus fallback resolution in `TrackShipment.tsx`. |

---

## 2. Architectural Design & Implementation

### A. Geocoding & Road-Network Routing (`shipment-service`)
- **`GeocodingService`**: Built-in coordinate mapping for major Indian logistics hubs (Mumbai, Bengaluru, Hyderabad, Chennai, Delhi, Pune, Kolkata, Jaipur, Ahmedabad, Kochi, etc.), standard coordinate format parser (`"lat, lng"`), and optional OSM Nominatim geocoding fallback. Throws `GeocodingException` (mapped to `400 Bad Request`) on unresolvable locations.
- **`RoutingService` (`OsrmRoutingService` & `MockRoutingService`)**:
  - `OsrmRoutingService`: Interfaces with OpenStreetMap OSRM driving engine (`/route/v1/driving/{lon1},{lat1};{lon2},{lat2}?overview=false`), extracting actual road distance in meters and converting to kilometers rounded to 2 decimal places.
  - `MockRoutingService`: Deterministic offline road highway routing engine with known verified routes (e.g. Mumbai <-> Hyderabad = 702.41 km) and highway curvature factor (1.30x) for offline CI/CD and test suites.
  - Configurable via `app.routing.provider=osrm` (production) and `app.routing.provider=mock` (test profile).

### B. Configurable Dynamic Pricing Model (`PricingService`)
Configured in `application.properties`:
- Pricing Version: `v1.0`
- Base Fare: `₹50.00`
- Per-km Rate: `₹1.20 / km`
- Minimum Fare: `₹80.00`
- Weight Rate: `₹15.00 / kg`
- Speed Multipliers: Standard (`1.0x`), Express (`1.5x`), Priority (`2.0x`)
- Formula:
  $$\text{DistanceFare} = \text{RouteDistanceKm} \times 1.20$$
  $$\text{WeightSurcharge} = \text{WeightKg} \times 15.00$$
  $$\text{Subtotal} = \text{BaseFare} + \text{DistanceFare} + \text{WeightSurcharge}$$
  $$\text{TotalFare} = \max(\text{Subtotal} \times \text{SpeedMultiplier}, \text{MinimumFare} \times \text{SpeedMultiplier})$$

### C. Pickup Date Validation (`ShipmentService`)
- Enforces business timezone: `ZoneId.of("Asia/Kolkata")`.
- Validates date against `LocalDate.now(ZoneId.of("Asia/Kolkata"))`.
- Rejects malformed strings (`DateTimeParseException`) or dates in the past with `InvalidShipmentDateException` (`400 Bad Request`).
- Default: When omitted, stamps today's date in `YYYY-MM-DD` ISO format.

### D. Data Schema & Persistence (`Shipment.java`)
Added columns:
- `route_distance_km` (`Double`)
- `final_price` (`Double`)
- `pricing_version` (`VARCHAR(255)`)
- `fare_breakdown` (`TEXT` JSON serialization of `FareBreakdownDto`)
- `pickup_latitude` / `pickup_longitude` (`Double`)
- `delivery_latitude` / `delivery_longitude` (`Double`)

### E. Frontend Enhancements (`React 19`)
- **`BookShipment.tsx`**:
  - Dynamic route quote preview connected to `POST /shipments/quote` with debounce.
  - Displays real-time road-route distance, detailed itemized fare breakdown (Base fare, Distance fare, Weight surcharge, Speed multiplier), and verified total price.
  - Pickup date input enforces `min={today}` and displays inline error warning when past dates are selected, disabling submission.
  - Confirmation modal presents confirmed price and route distance.
- **`Shipments.tsx`**:
  - Fixed `formatTimestamp` preventing `"Invalid Date"` display for relative ETA strings.
  - Displays confirmed shipment fare (e.g. `₹938.00`) and road distance (`702.41 km`).
- **`TrackShipment.tsx`**:
  - Displays current checkpoint with dual resolution (`currentLocation || location`).
  - Graceful ETA rendering without perpetual `"Calculating..."` or `"Invalid Date"`.

---

## 3. Comprehensive Verification Results

### A. Backend Unit & Integration Tests (Maven Surefire)
| Service | Test Classes | Tests Run | Pass | Fail | Error |
| :--- | :--- | :---: | :---: | :---: | :---: |
| [`eureka-server`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/eureka-server) | `EurekaServerApplicationTests` | 1 | 1 | 0 | 0 |
| [`api-gateway`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/api-gateway) | `ApiGatewayApplicationTests`, `GatewayRouteAndCorsConfigTest`, `JwtGatewayFilterFactoryTest` | 16 | 16 | 0 | 0 |
| [`auth-service`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/auth-service) | `AuthServiceApplicationTests`, `AuthControllerTest`, `JwtUtilTest`, `AuthServiceIntegrationTest` | 26 | 26 | 0 | 0 |
| [`shipment-service`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/shipment-service) | `ShipmentServiceApplicationTests`, `ShipmentControllerTest`, `ShipmentServiceIntegrationTest` | 24 | 24 | 0 | 0 |
| [`tracking-service`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/tracking-service) | `TrackingServiceApplicationTests`, `TrackingControllerTest`, `TrackingServiceIntegrationTest`, `LiveWebSocketEventFlowIntegrationTest`, `ShipmentTrackingAuthorizationIntegrationTest` | 37 | 37 | 0 | 0 |
| [`notification-service`](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/notification-service) | `NotificationServiceApplicationTests`, `NotificationControllerTest`, `NotificationServiceIntegrationTest` | 9 | 9 | 0 | 0 |
| **Total Backend** | **17 Test Classes** | **113** | **113** | **0** | **0** |

### B. Frontend Unit & Contract Tests
- Command: `npm test -- --run`
- Result: **12 / 12 passing** (100%)

### C. Frontend Production Build
- Command: `npm run build` (`tsc -b && vite build`)
- Result: **Build SUCCESS (0 errors)** in 7.23s

### D. End-to-End Live Integration Smoke Tests
- Command: `node scripts/e2e_smoke_test.mjs`
- Result: **13 / 13 scenarios passing** (100%) against live PostgreSQL 17 on port 5433 and Spring Cloud Gateway.

### E. Playwright Browser E2E Automation
- Command: `npm run test:e2e`
- Desktop Chrome: **17 / 17 passing**
- Mobile Chrome: **17 / 17 passing**
- Total Playwright: **34 / 34 passing** (100%)
- Validated:
  - Dynamic road route distance calculation (`702.41 km`) and pricing breakdown.
  - Past pickup date validation rejection and inline error display.
  - Verified absence of `"Invalid Date"` throughout customer shipments list.
  - Full authenticated booking, live telemetry, and administrative assignment workflows.

---

## 4. Git Working Tree Status

All modified files and new classes are located cleanly inside `C:\Users\ayith\Documents\SwiftDispatch`:
- Source modifications: `Shipment.java`, `ShipmentResponse.java`, `ShipmentController.java`, `ShipmentService.java`, `GlobalExceptionHandler.java`, `PublicTrackingResponse.java`, `BookShipment.tsx`, `Shipments.tsx`, `TrackShipment.tsx`, `shipmentApi.ts`, `api.ts`, `application.properties`, `application-test.properties`.
- New classes: `PricingQuoteRequest.java`, `PricingQuoteResponse.java`, `FareBreakdownDto.java`, `GeocodingService.java`, `GeoCoordinate.java`, `RoutingService.java`, `RouteResult.java`, `OsrmRoutingService.java`, `MockRoutingService.java`, `RoutingConfiguration.java`, `PricingService.java`, `InvalidShipmentDateException.java`, `GeocodingException.java`, `RoutingException.java`.
- Expanded test suites: `ShipmentControllerTest.java`, `ShipmentServiceIntegrationTest.java`, `03-customer-shipments.spec.ts`.

# SwiftDispatch — API Contracts Specification (`API_CONTRACTS.md`)

This document defines the formal, reconciled API contracts between the React/TypeScript frontend (FleetFlow) and the Spring Boot microservices behind the Spring Cloud Gateway.

---

## 1. Architecture & Gateway Path Conventions

Public requests route through Spring Cloud Gateway on port `8080`.
The gateway strips the `/api` prefix and routes downstream using Eureka load balancing:

| Public Gateway Path | Downstream Microservice | Downstream Path | Auth Required |
|---|---|---|---|
| `/api/auth/**` | `auth-service` (8081) | `/auth/**` | No (Public) |
| `/api/shipments/**` | `shipment-service` (8082) | `/shipments/**` | Yes (`Bearer <JWT>`) |
| `/api/tracking/**` | `tracking-service` (8083) | `/tracking/**` | Partial (Public read, Auth write) |
| `/api/notifications/**` | `notification-service` (8084) | `/notifications/**` | Yes (`Bearer <JWT>`) |

---

## 2. Standard Data Formats & Error Contract

### 2.1 Standard Error Response Structure
All microservices implement centralized exception handling (`@RestControllerAdvice`) returning consistent RFC 7807–compatible JSON error bodies:

```json
{
  "timestamp": "2026-10-21T10:30:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed: sender name cannot be blank",
  "path": "/api/shipments",
  "validationErrors": [
    {
      "field": "senderName",
      "rejectedValue": "",
      "message": "Sender name is required"
    }
  ]
}
```

### 2.2 Standard HTTP Status Codes
- `200 OK`: Request succeeded.
- `201 Created`: Resource successfully created.
- `204 No Content`: Successful update with no body returned.
- `400 Bad Request`: Validation failure or invalid domain transition.
- `401 Unauthorized`: Missing, expired, or cryptographically invalid token.
- `403 Forbidden`: Authenticated user lacks ownership or role permission for the resource.
- `404 Not Found`: Targeted resource does not exist.
- `409 Conflict`: Conflict with existing state (e.g., duplicate email address).

---

## 3. Microservice Contracts

### 3.1 Authentication & User Identity (`auth-service`)

#### Current Behavior vs. Proposed Reconciled Behavior
- **Confirmed Current:**
  - `POST /auth/register`: Takes `User` entity; returns `{"message": "Registration successful"}` or `200 OK` with `{"message": "Email already registered"}` (inappropriate 200 on conflict).
  - `POST /auth/login`: Takes `LoginRequest`; generates token with only `email` subject, omitting `userId` and `role`.
- **Proposed Reconciled:**
  - Token claims: Embed `sub` (email), `userId` (Long), `role` ("CUSTOMER", "ADMIN", "COURIER").
  - `POST /auth/register`: Returns `201 Created` with user info, or `409 Conflict` if email exists.
  - `POST /auth/login`: Returns `200 OK` with token and user profile object.

---

#### `POST /api/auth/register`
- **Auth:** Public
- **Request Body (`RegisterRequest`):**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "Password123!",
  "phone": "+91 98765 43210",
  "role": "CUSTOMER"
}
```
- **Validation Rules:**
  - `name`: `@NotBlank`, 2–100 characters.
  - `email`: `@NotBlank`, valid `@Email` format.
  - `password`: `@NotBlank`, min 6 characters.
  - `phone`: Optional, regex pattern.
  - `role`: Optional, defaults to `"CUSTOMER"`.
- **Success Response (`201 Created`):**
```json
{
  "message": "User registered successfully",
  "userId": 1,
  "email": "jane@example.com"
}
```
- **Error Responses:**
  - `400 Bad Request`: Validation error.
  - `409 Conflict`: `{"status": 409, "error": "Conflict", "message": "Email already registered"}`

---

#### `POST /api/auth/login`
- **Auth:** Public
- **Request Body (`LoginRequest`):**
```json
{
  "email": "jane@example.com",
  "password": "Password123!"
}
```
- **Validation Rules:**
  - `email`: `@NotBlank`, valid `@Email`.
  - `password`: `@NotBlank`.
- **Success Response (`200 OK`):**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "type": "Bearer",
  "user": {
    "id": 1,
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "CUSTOMER",
    "phone": "+91 98765 43210"
  }
}
```
- **Error Responses:**
  - `400 Bad Request`: Missing credentials.
  - `401 Unauthorized`: Invalid email or password.

---

### 3.2 Shipment Lifecycle (`shipment-service`)

#### Current Behavior vs. Proposed Reconciled Behavior
- **Confirmed Current:**
  - Raw `Shipment` entity exposed directly without DTOs.
  - Unauthenticated/unscoped `GET /shipments` returns all database shipments regardless of user.
  - No customer ownership validation on creation or retrieval.
  - No status update endpoint.
  - Disconnected field names: frontend form provides `sender`, `recipient`, `origin`, `destination`, `weight`, `speed`, `pickupDate`; backend expects `senderName`, `receiverName`, `pickupAddress`, `deliveryAddress`, etc.
- **Proposed Reconciled:**
  - Dedicated DTOs: `CreateShipmentRequest`, `ShipmentResponse`, `UpdateShipmentStatusRequest`.
  - Customer ownership enforcement: `customerId` is stamped from verified token; customers can only retrieve and list their own shipments.
  - Admins can query all shipments.
  - Formal status transitions with validation.

---

#### Shipment Status State Machine
Allowed transitions:
```
           +-----------------------------+
           |                             |
           v                             |
     [PROCESSING] -----------------> [CANCELLED]
           |                             ^
           v                             |
      [IN_TRANSIT] ----------------------+
           |                             ^
           v                             |
   [OUT_FOR_DELIVERY] -------------------+
           |
           v
      [DELIVERED] (Terminal)
```
- Allowed initial state: `PROCESSING`
- Permitted updates:
  - From `PROCESSING` &rarr; `IN_TRANSIT`, `CANCELLED`
  - From `IN_TRANSIT` &rarr; `OUT_FOR_DELIVERY`, `CANCELLED`
  - From `OUT_FOR_DELIVERY` &rarr; `DELIVERED`, `IN_TRANSIT` (rescheduled)
  - `DELIVERED` is terminal (cannot transition).
  - `CANCELLED` is terminal (cannot transition).
- Authorization:
  - `CUSTOMER`: Can transition own shipment from `PROCESSING` &rarr; `CANCELLED`.
  - `ADMIN` / `COURIER`: Can execute operational transitions (`IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`).

---

#### `POST /api/shipments`
- **Auth:** Required (`Bearer <JWT>`)
- **Request Body (`CreateShipmentRequest`):**
```json
{
  "senderName": "Jane Doe",
  "senderPhone": "+91 98765 43210",
  "pickupAddress": "Mumbai Distribution Hub",
  "receiverName": "John Smith",
  "receiverPhone": "+91 91234 56789",
  "deliveryAddress": "Hyderabad High-Tech City",
  "packageDescription": "Electronics and documents",
  "weight": 2.5,
  "speed": "priority",
  "pickupDate": "2026-10-25"
}
```
- **Validation Rules:**
  - `senderName`: `@NotBlank`, max 100 chars.
  - `pickupAddress`: `@NotBlank`, max 255 chars.
  - `receiverName`: `@NotBlank`, max 100 chars.
  - `deliveryAddress`: `@NotBlank`, max 255 chars.
  - `weight`: `@NotNull`, `@DecimalMin("0.1")`, `@DecimalMax("500.0")`.
  - `speed`: Optional, defaults to `"standard"` ("standard" | "express" | "priority").
- **Success Response (`201 Created` - `ShipmentResponse`):**
```json
{
  "id": 101,
  "trackingNumber": "SD-48291",
  "customerId": 1,
  "senderName": "Jane Doe",
  "senderPhone": "+91 98765 43210",
  "pickupAddress": "Mumbai Distribution Hub",
  "receiverName": "John Smith",
  "receiverPhone": "+91 91234 56789",
  "deliveryAddress": "Hyderabad High-Tech City",
  "packageDescription": "Electronics and documents",
  "weight": 2.5,
  "speed": "priority",
  "status": "Processing",
  "progress": 10,
  "eta": "Tomorrow, 8:00 PM",
  "createdAt": "2026-10-21T10:35:00Z"
}
```

---

#### `GET /api/shipments`
- **Auth:** Required (`Bearer <JWT>`)
- **Behavior:**
  - If role is `CUSTOMER`: Returns only shipments where `customerId == authenticatedUser.id`.
  - If role is `ADMIN`: Returns all shipments across all customers.
- **Success Response (`200 OK`):**
```json
[
  {
    "id": 101,
    "trackingNumber": "SD-48291",
    "origin": "Mumbai Distribution Hub",
    "destination": "Hyderabad High-Tech City",
    "status": "In Transit",
    "eta": "Tomorrow, 2:30 PM",
    "progress": 68,
    "createdAt": "2026-10-21T10:35:00Z"
  }
]
```

---

#### `GET /api/shipments/{id}`
- **Auth:** Required (`Bearer <JWT>`)
- **Access Control:** User must be owner (`customerId == user.id`) or have `ADMIN` role.
- **Success Response (`200 OK` - `ShipmentResponse`):**
  Returns full shipment details.
- **Error Responses:**
  - `401 Unauthorized`: Missing or invalid token.
  - `403 Forbidden`: Authenticated user does not own this shipment.
  - `404 Not Found`: Shipment ID does not exist.

---

#### `PATCH /api/shipments/{id}/status`
- **Auth:** Required (`Bearer <JWT>`)
- **Request Body (`UpdateShipmentStatusRequest`):**
```json
{
  "status": "In Transit",
  "reason": "Departed distribution hub",
  "location": "Pune Depot"
}
```
- **Validation Rules:**
  - `status`: `@NotBlank`, must match valid state transition rules.
- **Success Response (`200 OK` - `ShipmentResponse`):**
  Returns updated shipment with new status and updated timestamp.
- **Error Responses:**
  - `400 Bad Request`: Invalid transition (e.g., trying to transition `Delivered` &rarr; `Processing`).
  - `403 Forbidden`: Caller lacks permission to transition to the requested state.
  - `404 Not Found`: Shipment ID does not exist.

---

#### `PATCH /api/shipments/{id}/assign` and `PATCH /api/shipments/by-tracking/{trackingNumber}/assign`
- **Auth:** Required (`Bearer <JWT>` with `ADMIN` role)
- **Purpose:** Assigns, reassigns, or clears courier dispatch assignment for a shipment.
- **Request Body (`AssignCourierRequest`):**
```json
{
  "courierId": 1042,
  "courierName": "Rahul Mehta"
}
```
*(Passing `courierId: null` unassigns the shipment)*
- **Success Response (`200 OK` - `ShipmentResponse`):**
  Returns updated shipment with `assignedCourierId`, `assignedCourierName`, and `assignedAt`.
- **Error Responses:**
  - `400 Bad Request`: Cannot assign courier to terminal shipment (`Delivered` or `Cancelled`).
  - `401 Unauthorized`: Missing or invalid token.
  - `403 Forbidden`: Non-admin user attempting assignment.
  - `404 Not Found`: Shipment ID or tracking number does not exist.

---

#### `GET /shipments/internal/assignment/{trackingNumber}`
- **Auth:** Internal Inter-Service (Exempted from client JWT; consumed by `tracking-service`)
- **Purpose:** Fast assignment & eligibility lookup for telemetry authorization without exposing customer PII.
- **Success Response (`200 OK` - `ShipmentAssignmentResponse`):**
```json
{
  "trackingNumber": "SD-48291",
  "customerId": 101,
  "assignedCourierId": 1042,
  "assignedCourierName": "Rahul Mehta",
  "status": "In Transit",
  "exists": true,
  "eligible": true
}
```
*(If terminal state, `eligible: false`. If not found, `exists: false, eligible: false`)*

---

### 3.3 Tracking & Public Telemetry (`tracking-service`)

#### Current Behavior vs. Proposed Reconciled Behavior
- **Confirmed Current:**
  - `POST /tracking/update`: Accepts raw `TrackingEvent`, saves with current timestamp.
  - `GET /tracking/{trackingNumber}`: Returns list of `TrackingEvent`s sorted by timestamp descending.
- **Proposed Reconciled:**
  - Public Tracking Query (`GET /tracking/{trackingNumber}`): Can be accessed publicly by anyone with a valid tracking number. Returns aggregated logistics progress without exposing private customer identity or phone numbers.
  - Courier Event Telemetry (`POST /tracking/update`): Requires authentication with `COURIER` or `ADMIN` role. Validates coordinates and location.

---

#### `GET /api/tracking/{trackingNumber}`
- **Auth:** Public (Privacy-Preserving Tracking)
- **Response (`PublicTrackingSummaryResponse`):**
```json
{
  "trackingNumber": "SD-48291",
  "status": "In Transit",
  "progress": 68,
  "eta": "Tomorrow, 2:30 PM",
  "origin": "Mumbai",
  "destination": "Hyderabad",
  "distanceRemaining": "486 km",
  "lastUpdated": "8 min ago",
  "currentLocation": {
    "latitude": 18.35,
    "longitude": 78.2,
    "locationName": "NH 65 · Telangana"
  },
  "timeline": [
    {
      "title": "Shipment picked up",
      "location": "Mumbai Distribution Center",
      "timestamp": "2026-10-20T08:42:00Z",
      "completed": true
    },
    {
      "title": "In transit",
      "location": "NH 65 · Telangana",
      "timestamp": "2026-10-21T09:52:00Z",
      "completed": true,
      "current": true
    }
  ]
}
```
- **Privacy Assurance:** Excludes `customerId`, sender phone number, receiver phone number, and billing/price information.

---

#### `POST /api/tracking/update`
- **Auth:** Required (`Bearer <JWT>` with role `COURIER` or `ADMIN`)
- **Request Body (`CreateTrackingEventRequest`):**
```json
{
  "trackingNumber": "SD-48291",
  "latitude": 18.35,
  "longitude": 78.2,
  "location": "NH 65 · Telangana",
  "status": "In Transit"
}
```
- **Validation Rules:**
  - `trackingNumber`: `@NotBlank`.
  - `latitude`: `@NotNull`, between -90.0 and 90.0.
  - `longitude`: `@NotNull`, between -180.0 and 180.0.
  - `location`: `@NotBlank`, max 255 chars.
  - `status`: `@NotBlank`.
- **Authorization & Security Guards (Phase 6B):**
  - Identity is derived strictly from verified JWT claims (`userId`), ignoring any client-supplied request fields.
  - `COURIER`: Can submit telemetry updates **only** for active shipments explicitly assigned to them (`assignedCourierId == caller.userId`).
  - `ADMIN`: Dispatchers can submit updates for any active shipment (intake scan, dispatcher override).
  - Rejection criteria (guaranteed 0 database writes, 0 WebSocket broadcasts):
    - Non-existent shipment &rarr; `404 Not Found` (`ShipmentNotFoundException`)
    - Unassigned shipment (courier update) &rarr; `403 Forbidden` (`AccessDeniedException`)
    - Mismatched courier &rarr; `403 Forbidden` (`AccessDeniedException`)
    - Terminal shipment (`Delivered` or `Cancelled`) &rarr; `400 Bad Request` (`InvalidStatusTransitionException`)
    - Non-courier / non-admin (e.g. `CUSTOMER`) &rarr; `403 Forbidden`
    - Unauthenticated &rarr; `401 Unauthorized`
    - Invalid coordinates (&lt; -90 / &gt; 90 lat, &lt; -180 / &gt; 180 lng) &rarr; `400 Bad Request`
- **Success Response (`201 Created` - `TrackingEventResponse`):**
```json
{
  "id": 501,
  "trackingNumber": "SD-48291",
  "latitude": 18.35,
  "longitude": 78.2,
  "location": "NH 65 · Telangana",
  "status": "In Transit",
  "timestamp": "2026-10-21T10:38:00Z"
}
```
- **Real-Time Telemetry Broadcast:**
  On successful location update (via REST or STOMP), a `PublicTrackingEventMessage` is broadcast to `/topic/tracking/{trackingNumber}` containing strictly public telemetry (tracking number, lat, lng, location, status, timestamp) and zero customer PII.

---

#### WebSocket STOMP Ingress: `/app/tracking/update`
- **Protocol:** STOMP over WebSocket (`ws://<host>:8080/ws/tracking` or direct `8083`)
- **Auth:** STOMP `CONNECT` frame `Authorization: Bearer <JWT>` header
- **Principal:** `StompPrincipal` carrying verified `userId`, `email`, and `role`
- **Guards:** Identical Phase 6B authorization as REST (`TrackingService.updateLocation`): assigned courier verification, terminal lock, 0 DB persistence and 0 topic broadcasts on failure.

---

### 3.4 Notifications (`notification-service`)

#### Current Behavior vs. Proposed Reconciled Behavior
- **Confirmed Current:**
  - `Notification` entity lacks `title` field (has only `message`, `type`, `readStatus`, `userId`, `trackingNumber`).
  - `GET /notifications/user/{userId}`: Exposes arbitrary user IDs via path parameter with no authentication check, enabling horizontal privilege escalation.
  - No mark-as-read endpoint exists.
- **Proposed Reconciled:**
  - Added `title` field to `Notification` entity and DTO.
  - Authenticated context: `GET /api/notifications` resolves `userId` strictly from verified JWT token.
  - Added `PATCH /api/notifications/{id}/read` for individual read status toggle.
  - Added `PATCH /api/notifications/read-all` to mark all unread notifications read for the current user.

---

#### `GET /api/notifications`
- **Auth:** Required (`Bearer <JWT>`)
- **Behavior:** Returns notifications belonging strictly to the authenticated `userId` extracted from the verified token.
- **Success Response (`200 OK` - `List<NotificationResponse>`):**
```json
[
  {
    "id": 1,
    "type": "tracking",
    "title": "Shipment is moving",
    "message": "SD-48291 is currently in transit through Telangana.",
    "time": "8 min ago",
    "createdAt": "2026-10-21T10:30:00Z",
    "read": false,
    "trackingNumber": "SD-48291"
  },
  {
    "id": 2,
    "type": "delivery",
    "title": "Delivery completed",
    "message": "SD-48276 was successfully delivered in Bengaluru.",
    "time": "Yesterday",
    "createdAt": "2026-10-20T16:42:00Z",
    "read": true,
    "trackingNumber": "SD-48276"
  }
]
```

---

#### `PATCH /api/notifications/{id}/read`
- **Auth:** Required (`Bearer <JWT>`)
- **Access Control:** User must own the notification (`notification.userId == authenticatedUser.id`).
- **Success Response (`200 OK`):**
```json
{
  "id": 1,
  "read": true,
  "message": "Notification marked as read"
}
```
- **Error Responses:**
  - `401 Unauthorized`: Unauthenticated.
  - `403 Forbidden`: User does not own this notification.
  - `404 Not Found`: Notification not found.

---

#### `PATCH /api/notifications/read-all`
- **Auth:** Required (`Bearer <JWT>`)
- **Success Response (`200 OK`):**
```json
{
  "updatedCount": 4,
  "message": "All notifications marked as read"
}
```

---

#### `POST /api/notifications`
- **Auth:** Required (`Bearer <JWT>` with role `ADMIN` or internal service key)
- **Request Body (`CreateNotificationRequest`):**
```json
{
  "userId": 1,
  "title": "Shipment booking confirmed",
  "message": "SD-48291 has been successfully registered.",
  "type": "system",
  "trackingNumber": "SD-48291"
}
```
- **Success Response (`201 Created` - `NotificationResponse`):**
```json
{
  "id": 5,
  "userId": 1,
  "title": "Shipment booking confirmed",
  "message": "SD-48291 has been successfully registered.",
  "type": "system",
  "read": false,
  "trackingNumber": "SD-48291",
  "createdAt": "2026-10-21T10:40:00Z"
}
```

---

### 3.5 Admin & Fleet Management (Identified Capabilities & Gaps)

#### Current Frontend State (`Admin.tsx`)
The frontend contains an Operations Center page displaying:
- Fleet KPIs: Active couriers (38), Vehicles on route (31), Deliveries today (184), Average delivery (94.8%).
- Courier roster: `couriers` table (`C-1042`, `C-1087`, etc.) with statuses `"On route"`, `"Available"`, `"Break"`.
- Operational alerts: High-priority fleet notifications (`operationalAlerts`).

#### Backend Gap Identification
- **Confirmed Current Backend:** There is NO fleet microservice, courier repository, or operational metrics calculation in the backend. All data rendered in `Admin.tsx` originates from static mock constants in `frontend/src/data/operations.ts`.
- **Architectural Decision:** Per the working constraints, we do not invent a new fleet management microservice or fake infrastructure in Phase 3. Admin endpoints in `shipment-service` and `tracking-service` are restricted via `@PreAuthorize("hasRole('ADMIN')")` or role checks, allowing admins to view all shipments and trigger status changes. Full real-time telemetry and fleet management are scheduled for later phases.

---

## 4. Frontend-to-Backend Field Mapping Matrix

| Frontend Field (FleetFlow) | Backend DTO / Entity Field | Transformation / Notes |
|---|---|---|
| `form.sender` | `senderName` | Direct mapping via `CreateShipmentRequest` |
| `form.recipient` | `receiverName` | Direct mapping via `CreateShipmentRequest` |
| `form.origin` | `pickupAddress` | City or full address stored in `pickupAddress` |
| `form.destination` | `deliveryAddress` | City or full address stored in `deliveryAddress` |
| `form.weight` | `weight` | Double precision |
| `form.speed` | `speed` | `"standard"`, `"express"`, or `"priority"` |
| `form.pickupDate` | `pickupDate` | ISO Date string (`YYYY-MM-DD`) |
| `shipment.status` | `status` | Normalized enum (`Processing`, `In Transit`, `Out for Delivery`, `Delivered`, `Cancelled`) |
| `shipment.eta` | `eta` | Calculated or stored ETA string |
| `shipment.progress` | `progress` | Integer 0–100 percentage |
| `notification.read` | `readStatus` (entity) / `read` (DTO) | Entity column is `readStatus`, DTO exposes `read` |
| `notification.time` | `time` / `createdAt` | Relative formatted time in UI, ISO 8601 timestamp in DTO |
| `notification.title` | `title` | Added column to `notifications` table |
| `user.id` | `customerId` / `userId` | Stamped from verified JWT claims |

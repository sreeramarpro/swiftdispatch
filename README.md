# SwiftDispatch — Logistics & Courier Telemetry Platform

SwiftDispatch is an enterprise-grade logistics, shipment booking, and real-time courier tracking platform built with a modern React 19 single-page application and a reactive Spring Boot microservices backend.

---

## 1. System Architecture

```text
                                       +----------------------------+
                                       |      React Frontend        |
                                       |  (Vite + Tailwind on :5173)|
                                       +--------------+-------------+
                                                      |
                                           REST API & WebSocket
                                                      |
                                       +--------------v-------------+
                                       |      API Gateway           |
                                       |  (Spring Cloud on :8080)   |
                                       +--------------+-------------+
                                                      |
         +--------------------+-----------------------+-----------------------+--------------------+
         | (HTTP /api/auth)   | (HTTP /api/shipments) | (HTTP /api/tracking)  | (HTTP /api/notifs) | (STOMP /ws)
         v                    v                       v                       v                    v
+-----------------+  +------------------+  +---------------------+  +--------------------+  +---------------------+
|  Auth Service   |  | Shipment Service |  |  Tracking Service   |  |Notification Service|  | Tracking WebSocket  |
|  (Port :8081)   |  |   (Port :8082)   |  |    (Port :8083)     |  |    (Port :8084)    |  |    (Port :8083)     |
+--------+--------+  +--------+---------+  +----------+----------+  +---------+----------+  +----------+----------+
         |                    |                       |                       |                        |
         |                    +-----------------------+                       |                        |
         |                         Inter-Service Validation                   |                        |
         v                                    v                               v                        v
+-----------------+                  +-----------------+             +-------------------+             |
| PostgreSQL:     |                  | PostgreSQL:     |             | PostgreSQL:       |             |
| swift_auth      |                  | swift_shipment  |             | swift_tracking    |             |
+-----------------+                  +-----------------+             +-------------------+             |
                                                                                                       v
+---------------------------------------------------------------------------------------------------------------+
|                                      Eureka Service Discovery (:8761)                                         |
+---------------------------------------------------------------------------------------------------------------+
```

### Microservices Catalog
1. **`eureka-server`** (Port `8761`): Service registry and heartbeats.
2. **`api-gateway`** (Port `8080`): Central HTTP routing, JWT claim verification, header enrichment, and unified CORS filtering.
3. **`auth-service`** (Port `8081`): User registration, BCrypt authentication, role-based JWT issuance (`CUSTOMER`, `ADMIN`, `COURIER`).
4. **`shipment-service`** (Port `8082`): Shipment creation, tracking number generation (`SD-xxxxx`), state transitions, and courier assignment.
5. **`tracking-service`** (Port `8083`): Checkpoint logging, telemetry ingress authorization, and real-time STOMP WebSocket broadcasting over `/topic/tracking/{trackingNumber}`.
6. **`notification-service`** (Port `8084`): Lifecycle notification event delivery, persistence, and read/unread filtering.

---

## 2. Prerequisites

- **Java Development Kit:** Java 21 (Adoptium Temurin 21+ or OpenJDK 21)
- **Maven:** Bundled via project Maven Wrapper (`mvnw` / `mvnw.cmd`) or Maven 3.9+
- **Node.js:** Node.js v20+ (Node v24 LTS recommended) and npm v10+
- **PostgreSQL Database:** PostgreSQL 16 or 17 (local cluster or hosted instance)
- **Operating System:** Windows, macOS, or Linux (PowerShell examples provided below)

---

## 3. Environment & Database Configuration

Copy the template configuration:
```powershell
cp .env.example .env
```

### Required Environment Variables
Configure the following environment variables in your active shell or system:

```powershell
$env:DB_HOST = "localhost"
$env:DB_PORT = "5433"               # Port 5433 (isolated cluster) or 5432 (default service)
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your_postgres_password"
$env:JWT_SECRET = "your_secure_random_hmac_secret_key_at_least_32_characters_long"
$env:EUREKA_SERVER_URL = "http://localhost:8761/eureka/"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:5173"
```

To configure database credentials safely in Windows PowerShell without echoing secrets:
```powershell
[System.Environment]::SetEnvironmentVariable("DB_PORT", "5433", "User")
[System.Environment]::SetEnvironmentVariable("DB_USERNAME", "postgres", "User")
$p = Read-Host "Enter DB Password" -AsSecureString
[System.Environment]::SetEnvironmentVariable("DB_PASSWORD", [System.Runtime.InteropServices.Marshal]::PtrToStringAuto([System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($p)), "User")
```

### PostgreSQL Database Provisioning
The application uses an isolated local PostgreSQL 17 cluster configured on port **5433** at `C:\Users\ayith\.swiftdispatch_pgdata`.

> [!CAUTION]
> The registered Windows Service `postgresql-x64-17` runs the default system cluster at `C:\Program Files\PostgreSQL\17\data` on port **5432**. Do not use `Start-Service postgresql-x64-17` for the isolated port 5433 cluster.

To start the isolated cluster for interactive development:
```powershell
& "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\Users\ayith\.swiftdispatch_pgdata" -p 5433
```

To run the isolated cluster in the background (surviving terminal and session closures):
```powershell
# Detached background process via WMI (completely decoupled from invoking shell/job object):
$cmd = '"C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\Users\ayith\.swiftdispatch_pgdata" -p 5433'
Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine = $cmd}

# Alternative using PostgreSQL pg_ctl utility:
& "C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe" -D "C:\Users\ayith\.swiftdispatch_pgdata" -l "C:\Users\ayith\.swiftdispatch_pgdata\server.log" -o "-p 5433" start
```

Ensure the four application databases exist on your PostgreSQL server:
```sql
CREATE DATABASE swift_auth;
CREATE DATABASE swift_shipment;
CREATE DATABASE swift_tracking;
CREATE DATABASE swift_notification;
```

---

## 4. Application Startup Order

The services must be started in the following order. In each terminal session, ensure environment variables from the User scope are loaded into `$env:` before invoking the Maven wrapper:

```powershell
$env:DB_PORT = "5433"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = [System.Environment]::GetEnvironmentVariable("DB_PASSWORD", "User")
$env:JWT_SECRET = [System.Environment]::GetEnvironmentVariable("JWT_SECRET", "User")
```

### Step 1: Start Eureka Server
```powershell
cd backend/eureka-server
.\mvnw.cmd spring-boot:run
```
*Wait for Eureka dashboard at `http://localhost:8761` to report `UP` (approximately 5-10 seconds).*

### Step 2: Start Core Domain Services (in separate terminal windows)
```powershell
# Terminal 1: Auth Service (:8081)
cd backend/auth-service
$env:DB_PORT="5433"; $env:DB_USERNAME="postgres"; $env:DB_PASSWORD=[System.Environment]::GetEnvironmentVariable("DB_PASSWORD","User"); $env:JWT_SECRET=[System.Environment]::GetEnvironmentVariable("JWT_SECRET","User")
.\mvnw.cmd spring-boot:run

# Terminal 2: Shipment Service (:8082)
cd backend/shipment-service
$env:DB_PORT="5433"; $env:DB_USERNAME="postgres"; $env:DB_PASSWORD=[System.Environment]::GetEnvironmentVariable("DB_PASSWORD","User"); $env:JWT_SECRET=[System.Environment]::GetEnvironmentVariable("JWT_SECRET","User")
.\mvnw.cmd spring-boot:run

# Terminal 3: Tracking Service (:8083)
cd backend/tracking-service
$env:DB_PORT="5433"; $env:DB_USERNAME="postgres"; $env:DB_PASSWORD=[System.Environment]::GetEnvironmentVariable("DB_PASSWORD","User"); $env:JWT_SECRET=[System.Environment]::GetEnvironmentVariable("JWT_SECRET","User")
.\mvnw.cmd spring-boot:run

# Terminal 4: Notification Service (:8084)
cd backend/notification-service
$env:DB_PORT="5433"; $env:DB_USERNAME="postgres"; $env:DB_PASSWORD=[System.Environment]::GetEnvironmentVariable("DB_PASSWORD","User"); $env:JWT_SECRET=[System.Environment]::GetEnvironmentVariable("JWT_SECRET","User")
.\mvnw.cmd spring-boot:run
```

### Step 3: Start API Gateway
```powershell
# Terminal 5: API Gateway (:8080)
cd backend/api-gateway
$env:JWT_SECRET = [System.Environment]::GetEnvironmentVariable("JWT_SECRET", "User")
.\mvnw.cmd spring-boot:run
```
*API Gateway starts on `http://localhost:8080`.*

#### Service Readiness Check (Bounded Polling)
Rather than relying on fixed delays, verify that all 5 services are registered in Eureka and Gateway routes are active before initiating traffic:
```powershell
# Poll Eureka until all 5 services report UP
(Invoke-RestMethod -Uri "http://localhost:8761/eureka/apps" -Headers @{Accept="application/json"}).applications.application | Select-Object name
```

### Initial Bootstrap Administrator Provisioning
On first startup on a fresh database, if no administrator exists in the system, `auth-service` securely provisions an initial administrator if `BOOTSTRAP_ADMIN_PASSWORD` is supplied:
```powershell
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@swiftdispatch.com"
$env:BOOTSTRAP_ADMIN_PASSWORD = "your_secure_initial_admin_password"
```
Or configure permanently in the User environment block:
```powershell
[System.Environment]::SetEnvironmentVariable("BOOTSTRAP_ADMIN_PASSWORD", "your_secure_password", "User")
```

**Security Rules:**
- If any administrator already exists in the database, `auth-service` skips bootstrap provisioning and never modifies existing local accounts.
- If an administrator is deleted, `auth-service` does NOT silently recreate it unless `BOOTSTRAP_ADMIN_PASSWORD` is explicitly supplied and no admin accounts remain.
- The secret password is never printed to logs or console.
- If `BOOTSTRAP_ADMIN_PASSWORD` is blank or omitted, `auth-service` logs informational setup guidance without error and without creating an account.

> [!IMPORTANT]
> Public self-registration (`POST /api/auth/register`) strictly produces `CUSTOMER` accounts. Creating accounts with elevated roles (`ADMIN` or `COURIER`) requires an `Authorization: Bearer <ADMIN_JWT>` header belonging to an active, database-verified administrator. Non-admin callers or demoted accounts are rejected with RFC 7807 `403 Forbidden`.

### Step 4: Start Frontend Single Page Application
```powershell
# Terminal 6: Frontend (:5173)
cd frontend
npm install
npm run dev
```
*Access the application at `http://localhost:5173`.*

---

## 5. Verification & Testing

### Backend Unit & Integration Tests (94 Tests across 20 Test Classes)
Run tests for all microservices from the project root:
```powershell
cd backend/eureka-server; .\mvnw.cmd test; cd ../..
cd backend/auth-service; .\mvnw.cmd test; cd ../..
cd backend/shipment-service; .\mvnw.cmd test; cd ../..
cd backend/tracking-service; .\mvnw.cmd test; cd ../..
cd backend/notification-service; .\mvnw.cmd test; cd ../..
cd backend/api-gateway; .\mvnw.cmd test; cd ../..
```

### Full-Stack End-to-End Smoke Test (13 Operational Scenarios)
With all services and PostgreSQL running:
```powershell
node scripts/e2e_smoke_test.mjs
```
*Validates Eureka readiness, unauthenticated admin escalation block (403), bootstrap admin authentication, shipment creation, courier assignment RBAC, STOMP live WebSocket telemetry broadcasting, customer PII privacy sanitization, and terminal state enforcement.*

### Frontend Tests & Production Build
```powershell
cd frontend

# Run unit and contract tests
npm test -- --run

# Run TypeScript type check and production Vite bundle
npm run build
```

### Playwright Browser Automation & Visual QA Harness (30 Tests)
With the application stack running:
```powershell
cd frontend

# Run Playwright tests headlessly across Desktop and Mobile Chrome
npm run test:e2e

# View interactive HTML report with failure traces and screenshots
npm run test:e2e:report

# Run tests in visible headed browser
npx playwright test --headed
```

---

## 6. Endpoints Reference

| Service | Port | Endpoint Pattern | Description |
| :--- | :---: | :--- | :--- |
| **API Gateway** | `8080` | `http://localhost:8080/api/*` | Single entry point for all frontend requests |
| **Eureka Registry** | `8761` | `http://localhost:8761` | Web dashboard & instance status |
| **Auth API** | `8080` | `/api/auth/register`, `/api/auth/login` | User registration & authentication |
| **Shipments API** | `8080` | `/api/shipments`, `/api/shipments/{id}/assign` | Booking, lifecycle & assignments |
| **Public Tracking** | `8080` | `/api/tracking/{trackingNumber}` | Public checkpoint and status query |
| **Telemetry Ingress**| `8080` | `/api/tracking/update` | Courier authorized GPS coordinates update |
| **WebSocket / STOMP**| `8080` | `ws://localhost:8080/ws/tracking` | Live telemetry broadcast subscription |
| **Notifications** | `8080` | `/api/notifications`, `/api/notifications/{id}/read` | Alerts and messages |

---

## 7. Known Limitations & Unresolved Issues

1. **Ephemeral Local Storage Fallback**: The frontend preserves demo user state in `localStorage` for quick developer access. In production, demo accounts should be disabled or restricted behind feature flags.
2. **PostgreSQL Schema Migrations**: Schemas are currently managed via Hibernate `ddl-auto: update`. In enterprise staging/production deployments, Flyway or Liquibase migrations should be incorporated.
3. **Containerization**: Microservices currently run as standard local Java JARs/Spring Boot processes. Docker Compose orchestration is recommended for unified containerized deployments.
4. **Third-Party Map Tiles**: The Leaflet map uses OpenStreetMap public tile servers (`https://{s}.tile.openstreetmap.org`). In production deployments, an API-keyed tile provider (e.g., Mapbox, Google Maps, or self-hosted tile server) should be used.

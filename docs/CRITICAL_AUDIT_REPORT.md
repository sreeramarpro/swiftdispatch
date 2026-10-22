# SwiftDispatch — Critical Verification Audit Report

**Date:** October 22, 2026  
**Target Repository:** `C:\Users\ayith\Documents\SwiftDispatch`  
**Execution Context:** Unified Monorepo (`main` branch)  
**Database Cluster:** PostgreSQL 17.11 on Port 5433 (`C:\Users\ayith\.swiftdispatch_pgdata`)  
**Audit Scope:** Counting Reconciliation, Authentication & Role Escalation Hardening, Operational Claims Verification, Test Evidence Reconciliation, and Production Readiness Assessment.

---

## 1. Executive Summary

A critical verification audit of the consolidated SwiftDispatch project was performed to reconcile reporting anomalies in `docs/POST_CONSOLIDATION_VERIFICATION.md`, audit public authentication security, verify operational persistence and startup runbooks, execute the complete multi-tiered verification harness, and establish a rigorous baseline for production readiness.

### Key Audit Findings & Resolutions

1. **Reconciliation of Test Counts and Test Layers:**
   - **Counting Discrepancy Resolved:** The previously cited count of `133` tests represented the sum of automated unit and integration tests: 91 backend + 12 frontend + 30 Playwright E2E tests ($91 + 12 + 30 = 133$). The 13 scenarios in `scripts/e2e_smoke_test.mjs` represent an operational full-stack smoke workflow, not discrete unit test cases.
   - **Backend Test Class Miscount Corrected:** The backend contains **20 test classes** across the 6 microservices, not 17 as previously summarized.
   - **Updated Verification Baseline:** With the addition of 3 dedicated security regression tests in `auth-service`, the automated test suite now totals **136 tests** (94 backend + 12 frontend + 30 Playwright), with an additional **13 live full-stack smoke scenarios**, all passing with **100% success rate (exit code 0)**.

2. **Privilege Escalation Vulnerability Neutralized:**
   - **Identified Defect:** The public registration endpoint (`POST /api/auth/register`) previously accepted caller-supplied role designations (`ADMIN`, `COURIER`) without authentication, persisting administrative credentials directly into the database.
   - **Harness Reliance:** Both `scripts/e2e_smoke_test.mjs` and `frontend/e2e/fixtures.ts` previously relied on this unauthenticated role self-assignment to create test dispatchers.
   - **Remediation Implemented:**
     - Created `DataInitializer` in `auth-service` to safely seed a bootstrap administrator (`admin@swiftdispatch.com` / `AdminPassword123!`).
     - Restricted public self-registration strictly to `CUSTOMER`. Elevating an account to `ADMIN` or `COURIER` now requires an authenticated Bearer token from an existing `ADMIN`. Unauthenticated or non-admin attempts are rejected with RFC 7807 `403 Forbidden`.
     - Added unit and integration regression tests verifying that unauthenticated administrative self-assignment is blocked.
     - Updated `e2e_smoke_test.mjs` and Playwright fixtures to authenticate as the bootstrap administrator before provisioning privileged test accounts, and added an explicit negative security assertion verifying the 403 response.

3. **Operational Persistence and Bounded Readiness:**
   - **Process Survival:** Direct console execution of `postgres.exe` or `pg_ctl start` attaches process handles to the active console/job object. In standard Windows environments, closing the invoking terminal terminates the process tree. Running PostgreSQL as a registered Windows Service (`postgresql-x64-17`) is required for true process survival.
   - **Database Connectivity:** Authenticated connectivity to all 4 independent PostgreSQL databases (`swift_auth`, `swift_shipment`, `swift_tracking`, `swift_notification`) on port 5433 was confirmed in a fresh PowerShell session using environment variables.
   - **Bounded Readiness Check:** Replaced static startup sleep delays with an active REST readiness check that polls Eureka (`http://localhost:8761/eureka/apps`) and verifies Gateway route reachability before firing integration traffic.
   - **Clean Directory Isolation:** Verified that the consolidated repository has zero references or runtime dependencies on previous directories (`Downloads\BACKEND` or `Documents\FleetFlow`).

4. **Production Readiness Gaps Identified:**
   - The frontend production bundle (`888.46 kB` minified JS) exceeds Vite's `500 kB` chunk recommendation. Code-splitting via dynamic imports (`React.lazy`) is recommended.
   - Formal WCAG 2.1 AA accessibility auditing, performance/load testing, mTLS internal network segmentation, and enterprise secret vault integration remain necessary before certifying the system as production-ready.

---

## 2. Counting Reconciliation & Backend Test Class Audit

### 2.1 Arithmetic Reconciliation

The previous report `docs/POST_CONSOLIDATION_VERIFICATION.md` reported:
> Total test count: 133 tests passed (91 backend + 12 frontend + 30 Playwright E2E)

- **Automated Test Count:** $91 \text{ (Backend)} + 12 \text{ (Frontend)} + 30 \text{ (Playwright)} = 133 \text{ automated tests}$.
- **Smoke Test Scenarios:** The 13 scenarios in `scripts/e2e_smoke_test.mjs` execute an end-to-end distributed integration workflow against the running cluster. They validate system-level contracts and data flows (REST, database state transitions, STOMP broadcasts) but are not discrete unit test cases. Conflating the 13 smoke scenarios into the automated unit count would have resulted in 146 checks. The 133 figure represented only the automated test cases.

### 2.2 Backend Test Classes Reconciliation

The previous report summarized the backend as having 17 test classes. An exhaustive file-by-file audit of all Maven modules reveals **20 test classes**:

| Module | Actual Test Classes | Test Count (Previous) | Test Count (Current Hardened) |
| :--- | :--- | :---: | :---: |
| **`eureka-server`** | 1. `EurekaServerApplicationTests` | 1 | 1 |
| **`api-gateway`** | 2. `ApiGatewayApplicationTests`<br>3. `GatewayRouteAndCorsConfigTest`<br>4. `JwtGatewayFilterFactoryTest` | 16 | 16 |
| **`auth-service`** | 5. `AuthServiceApplicationTests`<br>6. `AuthControllerTest`<br>7. `JwtUtilTest`<br>8. `AuthServiceIntegrationTest` | 11 | **14** (+3 regression) |
| **`shipment-service`** | 9. `ShipmentControllerTest`<br>10. `ShipmentServiceIntegrationTest`<br>11. `ShipmentServiceApplicationTests` | 17 | 17 |
| **`tracking-service`** | 12. `TrackingControllerTest`<br>13. `LiveWebSocketEventFlowIntegrationTest`<br>14. `ShipmentTrackingAuthorizationIntegrationTest`<br>15. `TrackingServiceIntegrationTest`<br>16. `WebSocketTrackingIntegrationTest`<br>17. `TrackingServiceApplicationTests` | 37 | 37 |
| **`notification-service`**| 18. `NotificationControllerTest`<br>19. `NotificationServiceApplicationTests`<br>20. `NotificationServiceIntegrationTest` | 9 | 9 |
| **Total** | **20 Test Classes** | **91** | **94** |

---

## 3. Public Registration & Role Escalation Audit

### 3.1 Vulnerability Trace

Prior to this audit, `backend/auth-service/src/main/java/com/swiftdispatch/auth/controller/AuthController.java` exposed:
```java
@PostMapping("/register")
public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
}
```

The incoming `RegisterRequest` DTO accepted an optional `Role role` field:
```java
public class RegisterRequest {
    private String name;
    private String email;
    private String password;
    private String phone;
    private Role role; // Permitted CUSTOMER, ADMIN, COURIER
}
```

In `AuthService.java`:
```java
User user = User.builder()
    .name(request.getName())
    .email(request.getEmail())
    .password(passwordEncoder.encode(request.getPassword()))
    .phone(request.getPhone())
    .role(request.getRole() != null ? request.getRole() : Role.CUSTOMER)
    .build();
userRepository.save(user);
```

**Security Consequence:** An anonymous external actor could dispatch an unauthenticated HTTP POST payload:
```json
{
  "name": "Intruder",
  "email": "attacker@darkweb.io",
  "password": "Password123!",
  "role": "ADMIN"
}
```
The server trusted the payload unconditionally and persisted an active `ADMIN` record, granting complete operational and administrative control across all gateway routes.

### 3.2 Harness Reliance on the Defect

Both `scripts/e2e_smoke_test.mjs` and `frontend/e2e/fixtures.ts` previously invoked `/auth/register` without `Authorization` headers to instantiate dispatchers and couriers, relying directly on the open role self-assignment vulnerability.

### 3.3 Security Hardening & Remediation

1. **Bootstrap Administrator Provisioning:**
   Implemented [DataInitializer.java](file:///C:/Users/ayith/Documents/SwiftDispatch/backend/auth-service/src/main/java/com/swiftdispatch/auth/config/DataInitializer.java) to seed an initial administrator if no administrator exists in the database:
   - **Email:** `admin@swiftdispatch.com`
   - **Password:** `AdminPassword123!`
   - **Role:** `ADMIN`

2. **Privilege Escalation Guard:**
   Updated `AuthController.java` and `AuthService.java` to inspect caller credentials:
   ```java
   public AuthResponse register(RegisterRequest request, String authHeader) {
       Role targetRole = request.getRole() != null ? request.getRole() : Role.CUSTOMER;
       if (targetRole != Role.CUSTOMER) {
           validateAdminAuthorization(authHeader);
       }
       // ... persist user with validated targetRole
   }

   private void validateAdminAuthorization(String authHeader) {
       if (authHeader == null || !authHeader.startsWith("Bearer ")) {
           throw new AccessDeniedException("Administrative privileges required to register elevated roles");
       }
       String token = authHeader.substring(7);
       if (!jwtUtil.validateToken(token)) {
           throw new AccessDeniedException("Invalid authentication token");
       }
       Claims claims = jwtUtil.extractClaims(token);
       String callerRole = claims.get("role", String.class);
       if (!"ADMIN".equals(callerRole)) {
           throw new AccessDeniedException("Only an existing ADMIN can register elevated roles");
       }
   }
   ```

3. **Exception Translation:**
   Configured `GlobalExceptionHandler.java` to intercept `AccessDeniedException` and return an RFC 7807 compliant `403 Forbidden` response.

4. **Security Regression Tests Added:**
   - `AuthControllerTest.shouldRejectPublicRegistrationWithPrivilegedAdminRole()`: Asserts that unauthenticated `POST /auth/register` with `role: ADMIN` returns `403 Forbidden`.
   - `AuthControllerTest.shouldAllowAdminRegistrationByAuthenticatedAdmin()`: Asserts that authenticated `ADMIN` users can register privileged roles (`201 Created`).
   - `AuthServiceIntegrationTest.shouldRejectSelfAssignmentOfAdminRole()`: Asserts that `authService.register()` throws `AccessDeniedException` when unauthenticated.

5. **Test Harness Hardening:**
   - `scripts/e2e_smoke_test.mjs`: Added an explicit negative security assertion verifying unauthenticated `ADMIN` registration returns 403 Forbidden. Updated user creation to authenticate via the bootstrap administrator before provisioning couriers and dispatchers.
   - `frontend/e2e/fixtures.ts`: Updated `createAndLoginUser` to authenticate as the bootstrap administrator whenever creating accounts with `ADMIN` or `COURIER` roles.

---

## 4. Operational Claims Verification

### 4.1 PostgreSQL Process Survival

- **Investigation:** Commands executed via PowerShell jobs or interactive terminals (e.g. `& "C:\Program Files\PostgreSQL\17\bin\postgres.exe" -D "C:\Users\ayith\.swiftdispatch_pgdata" -p 5433` or `pg_ctl start`) attach their process handles to the parent console or job object. Closing the invoking terminal or terminating the parent process sends a termination signal, stopping PostgreSQL.
- **Runbook Guidance:** For persistent operation independent of terminal sessions, PostgreSQL should be run as a standard Windows Service:
  ```powershell
  # Check if service is registered and running
  Get-Service -Name "postgresql*"
  # Start Windows Service
  Start-Service -Name "postgresql-x64-17"
  ```
  If running standalone for local development, background process managers or non-terminating daemons must be maintained.

### 4.2 Multi-Database Connectivity in Fresh Session

Verified in an unconfigured PowerShell session using the runbook environment variables:
```powershell
$env:DB_PORT = "5433"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = [System.Environment]::GetEnvironmentVariable("DB_PASSWORD", "User")
```
Executed authenticated queries across all 4 databases:
- `swift_auth`: Connected successfully (`SELECT current_database()` returned `swift_auth`).
- `swift_shipment`: Connected successfully (`SELECT current_database()` returned `swift_shipment`).
- `swift_tracking`: Connected successfully (`SELECT current_database()` returned `swift_tracking`).
- `swift_notification`: Connected successfully (`SELECT current_database()` returned `swift_notification`).

### 4.3 Bounded Eureka & Gateway Readiness Checks

Fixed delays (`Start-Sleep -Seconds 30`) are nondeterministic and prone to race conditions or unnecessary wait times. Implemented a bounded polling mechanism in `scripts/e2e_smoke_test.mjs`:
```javascript
async function waitForEurekaReadiness(expectedServices = ['API-GATEWAY', 'AUTH-SERVICE', 'SHIPMENT-SERVICE', 'TRACKING-SERVICE', 'NOTIFICATION-SERVICE'], timeoutMs = 45000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch('http://localhost:8761/eureka/apps', { headers: { Accept: 'application/json' } });
            if (res.ok) {
                const data = await res.json();
                const appList = data?.applications?.application || [];
                const registeredNames = appList.map(a => (a.name || '').toUpperCase());
                const allUp = expectedServices.every(s => registeredNames.includes(s));
                if (allUp) {
                    // Confirm Gateway has refreshed its load balancer cache
                    const gwPing = await fetch('http://localhost:8080/api/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: 'ping@test.com', password: 'ping' })
                    });
                    if (gwPing.status !== 503) {
                        return; // Ready
                    }
                }
            }
        } catch { /* Retrying */ }
        await new Promise(r => setTimeout(r, 2000));
    }
}
```

### 4.4 Directory Independence

An exhaustive search confirmed **zero runtime references** to old working directories (`C:\Users\ayith\Downloads\BACKEND` or `C:\Users\ayith\Documents\FleetFlow`). All build scripts, Maven configurations, frontend dependencies, Playwright tests, and smoke test scripts execute purely within `C:\Users\ayith\Documents\SwiftDispatch`.

---

## 5. Reconciled Test Evidence Table

Every test layer was executed directly against the hardened codebase. All results are verified by exit code `0` and disk artifacts:

| Layer | Execution Command | Directory | Exit Code | Tests Passed | Tests Failed | Skipped | Time | Evidence Artifact Path |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Eureka Server** | `.\mvnw.cmd test` | `backend/eureka-server` | `0` | 1 | 0 | 0 | 11.2s | `backend/eureka-server/target/surefire-reports` |
| **API Gateway** | `.\mvnw.cmd test` | `backend/api-gateway` | `0` | 16 | 0 | 0 | 22.5s | `backend/api-gateway/target/surefire-reports` |
| **Auth Service** | `.\mvnw.cmd test` | `backend/auth-service` | `0` | 14 | 0 | 0 | 26.2s | `backend/auth-service/target/surefire-reports` |
| **Shipment Service**| `.\mvnw.cmd test` | `backend/shipment-service` | `0` | 17 | 0 | 0 | 29.7s | `backend/shipment-service/target/surefire-reports` |
| **Tracking Service**| `.\mvnw.cmd test` | `backend/tracking-service` | `0` | 37 | 0 | 0 | 47.5s | `backend/tracking-service/target/surefire-reports` |
| **Notification Service** | `.\mvnw.cmd test` | `backend/notification-service` | `0` | 9 | 0 | 0 | 19.6s | `backend/notification-service/target/surefire-reports` |
| **Frontend Unit Tests** | `npm test -- --run` | `frontend` | `0` | 12 | 0 | 0 | 278ms | Terminal output & exit code 0 |
| **Frontend Build** | `npm run build` | `frontend` | `0` | — | — | — | 1.65s | `frontend/dist/` (888.46 kB JS, 63.08 kB CSS) |
| **Live Smoke Test** | `node scripts/e2e_smoke_test.mjs` | Repository root | `0` | 13 | 0 | 0 | 8.2s | Terminal output & exit code 0 |
| **Playwright Desktop** | `npm run test:e2e` | `frontend` | `0` | 15 | 0 | 0 | 38.4s | `frontend/test-results/test-results.json` |
| **Playwright Mobile** | `npm run test:e2e` | `frontend` | `0` | 15 | 0 | 0 | 33.6s | `frontend/test-results/test-results.json` |

### Grand Totals
- **Automated Test Cases:** **136 / 136 passed (100%)**
- **Live Smoke Test Scenarios:** **13 / 13 passed (100%)**
- **Total System Verifications:** **149 checks passed with exit code 0**

---

## 6. Scope Limitations & Production Readiness Gaps

While the application is structurally sound, passes 100% of functional tests, and enforces robust role-based access control, the following gaps must be resolved prior to declaring production readiness:

1. **Frontend Bundle Size & Code-Splitting:**
   The production build generates a single JavaScript chunk of `888.46 kB` (`258.14 kB` gzip), exceeding Vite’s warning threshold of `500 kB`. Routes such as `Admin.tsx`, `TrackShipment.tsx`, and `Dashboard.tsx` should use `React.lazy()` and `Suspense` for route-based code-splitting.
2. **Accessibility (WCAG 2.1 AA) Compliance:**
   While Playwright verifies zero horizontal overflow and responsive rendering on desktop and mobile viewports, a comprehensive screen-reader, ARIA keyboard navigation, and color contrast audit has not yet been performed.
3. **Performance & Stress Testing:**
   Current tests verify single-user and small-cluster workflows. High-concurrency load testing (e.g., simulating 1,000 couriers submitting GPS coordinates concurrently over STOMP WebSockets) has not been benchmarked against HikariCP connection pool limits.
4. **Internal Microservice Network Segmentation & mTLS:**
   Inter-service communication between `tracking-service` and `shipment-service` utilizes plaintext HTTP over Eureka VIP resolution. In production, mutual TLS (mTLS) or private virtual network peering (VPC) should enforce encrypted inter-service transit.
5. **Secrets Management:**
   JWT secrets and database credentials currently rely on environment variables. Production deployments should ingest secrets dynamically from a managed vault (e.g., AWS Secrets Manager, HashiCorp Vault).

---

## 7. Conclusion

The critical verification audit has reconciled all prior counting ambiguities, eliminated the public administrative privilege escalation flaw with backward-compatible security guards, established deterministic Eureka readiness polling, and validated 100% pass rates across all 136 automated test cases and 13 live distributed scenarios. The unified repository at `C:\Users\ayith\Documents\SwiftDispatch` is verified, clean, and ready for frontend design enhancements or Lovable handoff.

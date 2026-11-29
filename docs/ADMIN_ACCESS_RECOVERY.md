# SwiftDispatch — Admin Access Recovery & Bootstrap Specification

## 1. Executive Summary & Context

During the security hardening phase of SwiftDispatch, the hardcoded bootstrap administrator password was completely eliminated from source code, configuration files, and documentation. In its place, `DataInitializer.java` was configured to provision a single system administrator account dynamically only when:
1. No administrator account (`role = 'ADMIN'` or `'ROLE_ADMIN'`) exists in PostgreSQL (`swift_auth.users`).
2. An environment variable or Spring configuration property `BOOTSTRAP_ADMIN_PASSWORD` (or `app.bootstrap-admin.password`) is explicitly supplied by the operator.

However, an operational challenge arose when administrators needed to recover access (e.g. lost credentials, credential rotation) in an existing database environment:
Because `DataInitializer.java` checked `if (userRepository.existsByRole("ADMIN") ... return;)`, any subsequent restart of `auth-service` silently skipped processing. Operators who supplied a new `BOOTSTRAP_ADMIN_PASSWORD` found that their credentials were not updated, leaving the system in a locked-out state unless direct database surgery was performed.

This document details the audit of the bootstrap mechanism, the database state, and the implemented recovery path that restores administrative access **without revealing/printing passwords, hardcoding credentials, bypassing role checks, or creating duplicate administrator entities**.

---

## 2. Database Audit & Account Verification

A live query against the running PostgreSQL database (`swift_auth` on port 5433) confirmed the state of administrative identities:

```sql
SELECT id, name, email, role, phone FROM users WHERE email = 'admin@swiftdispatch.com';
```

**Result:**
| ID | Name | Email | Role | Phone |
|:---|:-----|:------|:-----|:------|
| `211` | System Administrator | `admin@swiftdispatch.com` | `ADMIN` | `+91 9999999999` |

### Key Invariants Identified:
1. **Single Canonical Admin Identity:** The official administrator account is `admin@swiftdispatch.com` (User ID `211`).
2. **Password Stored as BCrypt Hash:** Passwords in `swift_auth.users` are hashed using Spring Security's `BCryptPasswordEncoder`. Plaintext credentials never exist in storage.
3. **Guard Logic in `DataInitializer.java`:**
   ```java
   if (userRepository.existsByRole("ADMIN") || userRepository.existsByRole("ROLE_ADMIN")) {
       log.debug("Administrative account(s) already exist; skipping bootstrap provisioning.");
       return;
   }
   ```
   This guard effectively prevented accidental creation of duplicate administrators, but also completely blocked password recovery or credential rotation.

---

## 3. Recovery Mechanism Design & Implementation

To provide a safe, repeatable, and audited administrative recovery flow, `DataInitializer.java` was updated with a controlled operator override property:

```properties
# Environment variable: BOOTSTRAP_ADMIN_RESET=true
# Spring property:     app.bootstrap-admin.force-reset=true
```

### Behavioral Specification:
1. **Default Startup (`BOOTSTRAP_ADMIN_RESET=false`):**
   - Normal operation is preserved.
   - If an administrator exists, `DataInitializer` skips provisioning.
   - Existing passwords and user records are completely untouched.

2. **Recovery Startup (`BOOTSTRAP_ADMIN_RESET=true`):**
   - When an operator explicitly sets `BOOTSTRAP_ADMIN_RESET=true` (or `-Dapp.bootstrap-admin.force-reset=true`) AND provides a non-blank `BOOTSTRAP_ADMIN_PASSWORD`:
   - `DataInitializer` resolves the canonical admin account (`admin@swiftdispatch.com` or configured `BOOTSTRAP_ADMIN_EMAIL`).
   - If the account exists, it re-encodes the new password using `BCryptPasswordEncoder` and saves the entity with role `ADMIN`.
   - It logs an audit message:
     ```
     INFO c.s.auth.config.DataInitializer : Administrative account password securely updated for: admin@swiftdispatch.com
     ```
   - **Zero Password Exposure:** The raw password is never logged, printed, or sent over unencrypted channels.
   - **Zero Schema/Data Loss:** Existing customer accounts, shipments, tracking telemetry, and courier records remain 100% intact.

---

## 4. Operator Step-by-Step Recovery Guide

When an administrator needs to recover access or rotate credentials in development, staging, or production:

### Step 1: Set New Admin Password and Recovery Flag in Environment
In PowerShell:
```powershell
# Set the desired secure password in the environment (never commit to git)
$env:BOOTSTRAP_ADMIN_PASSWORD = "<YourNewSecurePassword>"

# Enable the one-time reset flag
$env:BOOTSTRAP_ADMIN_RESET = "true"
```

In Linux / macOS / Bash:
```bash
export BOOTSTRAP_ADMIN_PASSWORD="<YourNewSecurePassword>"
export BOOTSTRAP_ADMIN_RESET="true"
```

### Step 2: Restart `auth-service`
Restart the `auth-service` microservice. Upon startup, `DataInitializer` will:
1. Detect `BOOTSTRAP_ADMIN_RESET=true`.
2. Locate `admin@swiftdispatch.com`.
3. Hash the new password with BCrypt.
4. Update the database record securely.
5. Log: `Administrative account password securely updated for: admin@swiftdispatch.com`.

### Step 3: Remove Recovery Flag
Clear the reset flag so subsequent normal restarts do not trigger resets:
```powershell
$env:BOOTSTRAP_ADMIN_RESET = "false"
```

### Step 4: Sign In via Official Portal
Navigate to `/login` or submit an authentication request to the API Gateway:
```http
POST http://localhost:8080/api/auth/login
Content-Type: application/json

{
  "email": "admin@swiftdispatch.com",
  "password": "<YourNewSecurePassword>"
}
```
**Response (200 OK):**
```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": 211,
    "name": "System Administrator",
    "email": "admin@swiftdispatch.com",
    "role": "ADMIN"
  }
}
```

The resulting JWT grants full administrative access (`ROLE_ADMIN`) to assign couriers, inspect system audit logs, and manage operations.

---

## 5. Security & Invariant Checklist

- [x] **No hardcoded credentials:** Passwords originate exclusively from external environment variables.
- [x] **Zero plaintext leakage:** Passwords are never written to disk, logged, or serialized into JSON responses.
- [x] **Role check integrity preserved:** The API Gateway and downstream services enforce `ROLE_ADMIN` on privileged routes (`/shipments/{id}/assign`).
- [x] **Non-destructive:** Database tables and existing records are never wiped or reset.
- [x] **Unit & Regression tested:** `DataInitializerTest.java` includes isolated unit tests for `shouldResetAdminPasswordWhenForceResetRequested` and `shouldSkipProvisioningWhenAdminAlreadyExists`.

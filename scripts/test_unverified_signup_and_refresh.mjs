import crypto from "crypto"

const GATEWAY_URL = process.env.GATEWAY_URL || "http://localhost:8080/api"
const INSPECTION_URL = process.env.INSPECTION_URL || "http://127.0.0.1:1026/emails"

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers || {}),
    },
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = { raw: text }
  }
  return { status: res.status, ok: res.ok, body: json }
}

function parseJwt(token) {
  const base64Url = token.split(".")[1]
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/")
  const jsonPayload = Buffer.from(base64, "base64").toString("utf8")
  return JSON.parse(jsonPayload)
}

async function run() {
  console.log("=================================================================")
  console.log(" SWIFTDISPATCH — SIGNUP & REFRESH VERIFICATION AUDIT")
  console.log("=================================================================")

  // Clean test mailbox before beginning
  await fetchJson(INSPECTION_URL, { method: "DELETE" })

  const unique = Date.now()
  const email = `signup_refresh_${unique}@example.com`
  const password = `StrongPass_${crypto.randomBytes(6).toString("hex")}!1`
  const name = "Signup Refresh Tester"

  // -------------------------------------------------------------------------
  // 1. Proof 1: Registration leaves email_verified = false in database
  // -------------------------------------------------------------------------
  const regRes = await fetchJson(`${GATEWAY_URL}/auth/register`, {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  })

  if (regRes.status !== 201) {
    throw new Error(`Registration failed: HTTP ${regRes.status} body: ${JSON.stringify(regRes.body)}`)
  }
  if (regRes.body.emailVerified !== false) {
    throw new Error(`Expected emailVerified = false on registration response, got: ${regRes.body.emailVerified}`)
  }
  console.log(`[PASS] Proof 1: Registration created unverified customer account (HTTP 201, emailVerified=false)`)

  // -------------------------------------------------------------------------
  // 2. Proof 2: An unverified user's JWT contains emailVerified: false
  // -------------------------------------------------------------------------
  const loginRes = await fetchJson(`${GATEWAY_URL}/auth/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })

  if (loginRes.status !== 200 || !loginRes.body?.token) {
    throw new Error(`Login failed: HTTP ${loginRes.status}`)
  }
  const unverifiedJwt = loginRes.body.token
  const claims1 = parseJwt(unverifiedJwt)
  if (claims1.emailVerified !== false) {
    throw new Error(`Expected JWT claim emailVerified=false, got: ${claims1.emailVerified}`)
  }
  console.log(`[PASS] Proof 2: Initial JWT claims verify: emailVerified = false (sub: ${claims1.sub})`)

  // -------------------------------------------------------------------------
  // 3. Proof 3: Attempting to book a shipment with unverified JWT returns HTTP 403 Forbidden
  // -------------------------------------------------------------------------
  const bookingPayload = {
    senderName: name,
    senderPhone: "+91 9123456789",
    pickupAddress: "Mumbai Nariman Point Hub",
    receiverName: "Destination Office",
    receiverPhone: "+91 9123456780",
    deliveryAddress: "Pune IT Park Hinjewadi",
    pickupDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    packageDescription: "Audit Documents",
    weight: 3.0,
    speed: "STANDARD",
  }

  const unverifiedBookingRes = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${unverifiedJwt}` },
    body: JSON.stringify(bookingPayload),
  })

  if (unverifiedBookingRes.status !== 403) {
    throw new Error(`Expected HTTP 403 for unverified shipment booking, got: HTTP ${unverifiedBookingRes.status}`)
  }
  console.log(`[PASS] Proof 3: Server-side enforcement blocked unverified booking: HTTP 403 Forbidden`)

  // -------------------------------------------------------------------------
  // 4. Proof 4: Browser refresh does NOT grant access or mark the user verified
  // -------------------------------------------------------------------------
  // Simulate browser reload calling /auth/me to rehydrate session
  const meRes = await fetchJson(`${GATEWAY_URL}/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${unverifiedJwt}` },
  })

  if (meRes.status !== 200) {
    throw new Error(`/auth/me rehydration failed: HTTP ${meRes.status}`)
  }
  if (meRes.body.user.emailVerified !== false) {
    throw new Error(`Browser rehydration returned emailVerified=true unexpectedly!`)
  }
  const rehydratedClaims = parseJwt(meRes.body.token)
  if (rehydratedClaims.emailVerified !== false) {
    throw new Error(`Rehydrated token claim emailVerified is true!`)
  }

  // Attempt booking with rehydrated token -> MUST STILL FAIL 403
  const rehydratedBookingRes = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${meRes.body.token}` },
    body: JSON.stringify(bookingPayload),
  })

  if (rehydratedBookingRes.status !== 403) {
    throw new Error(`Expected HTTP 403 after reload rehydration, got: HTTP ${rehydratedBookingRes.status}`)
  }
  console.log(`[PASS] Proof 4: Browser reload rehydration preserves emailVerified=false (booking still returns HTTP 403)`)

  // -------------------------------------------------------------------------
  // 5. Proof 5: Completing verification via the email token updates email_verified = true
  // -------------------------------------------------------------------------
  await new Promise((r) => setTimeout(r, 1200))
  const capturedRes = await fetchJson(INSPECTION_URL)
  const capturedMail = (capturedRes.body || []).find((m) => m.to.some((a) => a.includes(email)))
  if (!capturedMail?.token) {
    throw new Error(`Verification email not captured on SMTP server for ${email}`)
  }

  const verifyRes = await fetchJson(`${GATEWAY_URL}/auth/verify-email`, {
    method: "POST",
    body: JSON.stringify({ token: capturedMail.token }),
  })

  if (verifyRes.status !== 200 || !verifyRes.body.success) {
    throw new Error(`verify-email failed: HTTP ${verifyRes.status} body: ${JSON.stringify(verifyRes.body)}`)
  }
  if (!verifyRes.body.token || verifyRes.body.user?.emailVerified !== true) {
    throw new Error(`verify-email response missing fresh token or verified user: ${JSON.stringify(verifyRes.body)}`)
  }
  const freshVerifiedJwt = verifyRes.body.token
  const claims2 = parseJwt(freshVerifiedJwt)
  if (claims2.emailVerified !== true) {
    throw new Error(`Expected fresh JWT claim emailVerified=true, got: ${claims2.emailVerified}`)
  }
  console.log(`[PASS] Proof 5: Verification token consumed. Fresh JWT returned with claim emailVerified = true`)

  // -------------------------------------------------------------------------
  // 6. Proof 6: Old JWT (with emailVerified: false) remains restricted even after DB update
  // -------------------------------------------------------------------------
  const staleBookingRes = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${unverifiedJwt}` },
    body: JSON.stringify(bookingPayload),
  })

  if (staleBookingRes.status !== 403) {
    throw new Error(`Stateless claim immutability violated! Old JWT with emailVerified=false was accepted: HTTP ${staleBookingRes.status}`)
  }
  console.log(`[PASS] Proof 6: Old JWT remains restricted post-verification (HTTP 403: stateless claim immutability verified)`)

  // -------------------------------------------------------------------------
  // 7. Proof 7: Fresh JWT allows booking shipments (HTTP 201 Created)
  // -------------------------------------------------------------------------
  const verifiedBookingRes = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${freshVerifiedJwt}` },
    body: JSON.stringify(bookingPayload),
  })

  if (verifiedBookingRes.status !== 201 || !verifiedBookingRes.body?.trackingNumber) {
    throw new Error(`Booking with fresh verified JWT failed: HTTP ${verifiedBookingRes.status} body: ${JSON.stringify(verifiedBookingRes.body)}`)
  }
  console.log(`[PASS] Proof 7: Fresh verified JWT successfully created shipment (HTTP 201, Tracking: ${verifiedBookingRes.body.trackingNumber})`)

  // -------------------------------------------------------------------------
  // 8. Proof 8: Tampered or fabricated verification tokens are rejected (HTTP 400)
  // -------------------------------------------------------------------------
  const fabricatedTokenRes = await fetchJson(`${GATEWAY_URL}/auth/verify-email`, {
    method: "POST",
    body: JSON.stringify({ token: "deadbeef0000111122223333444455556666777788889999aaaabbbbccccdddd" }),
  })
  if (fabricatedTokenRes.status !== 400) {
    throw new Error(`Expected HTTP 400 for fabricated verification token, got: HTTP ${fabricatedTokenRes.status}`)
  }

  // Token reuse rejection (replay attack)
  const reuseTokenRes = await fetchJson(`${GATEWAY_URL}/auth/verify-email`, {
    method: "POST",
    body: JSON.stringify({ token: capturedMail.token }),
  })
  if (reuseTokenRes.status !== 400) {
    throw new Error(`Expected HTTP 400 for replayed verification token, got: HTTP ${reuseTokenRes.status}`)
  }
  console.log(`[PASS] Proof 8: Fabricated and already-consumed verification tokens rejected with HTTP 400 Bad Request`)

  // -------------------------------------------------------------------------
  // 9. Proof 9: Malicious requests attempting to set email_verified = true or role = ADMIN
  // -------------------------------------------------------------------------
  const maliciousEmail = `attacker_${unique}@example.com`
  const maliciousReg = await fetchJson(`${GATEWAY_URL}/auth/register`, {
    method: "POST",
    body: JSON.stringify({
      name: "Attacker",
      email: maliciousEmail,
      password: "AttackPassword123!",
      role: "ADMIN",
      emailVerified: true,
    }),
  })

  if (maliciousReg.status !== 403) {
    throw new Error(`Privilege escalation vulnerability: unauthenticated role assignment returned HTTP ${maliciousReg.status}`)
  }
  console.log(`[PASS] Proof 9: Malicious registration attempting self-role escalation rejected with HTTP 403 Forbidden`)

  console.log("=================================================================")
  console.log(" ALL 9 SERVER-SIDE ENFORCEMENT PROOFS PASSED WITH EVIDENCE!     ")
  console.log("=================================================================")
}

run().catch((err) => {
  console.error("TEST FAILED:", err)
  process.exit(1)
})

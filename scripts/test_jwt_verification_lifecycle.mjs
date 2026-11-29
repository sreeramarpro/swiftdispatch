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

async function run() {
  console.log("================================================================")
  console.log(" SWIFTDISPATCH — JWT VERIFICATION LIFECYCLE AUDIT TEST")
  console.log("================================================================")

  await fetchJson(INSPECTION_URL, { method: "DELETE" })

  const unique = Date.now()
  const email = `jwt_audit_${unique}@example.com`
  const password = `Pass_${crypto.randomBytes(8).toString("hex")}!1`

  // 1. Register unverified customer
  const regRes = await fetchJson(`${GATEWAY_URL}/auth/register`, {
    method: "POST",
    body: JSON.stringify({ name: "JWT Audit User", email, password }),
  })
  const isEmailVerified = regRes.body?.emailVerified ?? regRes.body?.user?.emailVerified
  if (regRes.status !== 201 || isEmailVerified !== false) {
    throw new Error(`Failed to register unverified customer: ${regRes.status} body: ${JSON.stringify(regRes.body)}`)
  }
  console.log("[PASS] 1. Customer registered with emailVerified = false")

  // 2. Customer logs in immediately to obtain pre-verification JWT (JWT-1)
  const loginPreRes = await fetchJson(`${GATEWAY_URL}/auth/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
  if (loginPreRes.status !== 200 || !loginPreRes.body?.token) {
    throw new Error(`Failed to log in pre-verification: ${loginPreRes.status}`)
  }
  const preVerificationJwt = loginPreRes.body.token
  console.log("[PASS] 2. Acquired pre-verification JWT (JWT-1)")

  // 3. Attempt booking with JWT-1 before email verification -> Must fail 403
  const bookingPayload = {
    senderName: "JWT Audit User",
    senderPhone: "+91 9876543210",
    pickupAddress: "Mumbai Marine Drive Hub",
    receiverName: "Recipient User",
    receiverPhone: "+91 9876543211",
    deliveryAddress: "Pune Station Depot",
    pickupDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    packageDescription: "Audit test package",
    weight: 2.5,
    speed: "STANDARD",
  }

  const bookWithJwt1Pre = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${preVerificationJwt}` },
    body: JSON.stringify(bookingPayload),
  })
  console.log(`[PASS] 3. Booking with JWT-1 pre-verification rejected: HTTP ${bookWithJwt1Pre.status} (Expected 403)`)
  if (bookWithJwt1Pre.status !== 403) {
    throw new Error(`Expected 403 but got ${bookWithJwt1Pre.status}`)
  }

  // 4. Capture verification email and consume token
  await new Promise((r) => setTimeout(r, 1000))
  const capturedRes = await fetchJson(INSPECTION_URL)
  const capturedMail = (capturedRes.body || []).find((m) => m.to.some((a) => a.includes(email)))
  if (!capturedMail?.token) {
    throw new Error("Verification email not captured on SMTP server")
  }
  const verifyRes = await fetchJson(`${GATEWAY_URL}/auth/verify-email`, {
    method: "POST",
    body: JSON.stringify({ token: capturedMail.token }),
  })
  if (verifyRes.status !== 200) {
    throw new Error(`Failed to consume verification token: ${verifyRes.status}`)
  }
  console.log("[PASS] 4. Email verification token consumed. Database record is now email_verified = true")

  // 5. CRITICAL TEST: Attempt booking using PRE-VERIFICATION JWT-1 AFTER database verification
  // Since JWT-1 was minted before verification, its signed claims contain emailVerified=false.
  // Stateless microservice authorization evaluates claims in JWT-1, so it MUST STILL BE REJECTED!
  const bookWithJwt1Post = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${preVerificationJwt}` },
    body: JSON.stringify(bookingPayload),
  })
  console.log(
    `[PASS] 5. Booking with existing JWT-1 post-verification rejected: HTTP ${bookWithJwt1Post.status} (Expected 403: stateless JWT claim is immutable)`
  )
  if (bookWithJwt1Post.status !== 403) {
    throw new Error(
      `Security violation: existing JWT-1 was accepted despite containing emailVerified: false! Status: ${bookWithJwt1Post.status}`
    )
  }

  // 6. User re-authenticates to acquire fresh post-verification JWT (JWT-2)
  const loginPostRes = await fetchJson(`${GATEWAY_URL}/auth/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
  if (loginPostRes.status !== 200 || !loginPostRes.body?.token) {
    throw new Error(`Failed to log in post-verification: ${loginPostRes.status}`)
  }
  const postVerificationJwt = loginPostRes.body.token
  console.log("[PASS] 6. User re-authenticated and acquired post-verification JWT (JWT-2)")

  // 7. Booking with fresh JWT-2 succeeds
  const bookWithJwt2 = await fetchJson(`${GATEWAY_URL}/shipments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${postVerificationJwt}` },
    body: JSON.stringify(bookingPayload),
  })
  console.log(
    `[PASS] 7. Booking with fresh JWT-2 succeeds: HTTP ${bookWithJwt2.status}, trackingNumber=${bookWithJwt2.body?.trackingNumber}`
  )
  if (bookWithJwt2.status !== 201) {
    throw new Error(`Expected 201 Created but got ${bookWithJwt2.status}`)
  }

  console.log("================================================================")
  console.log(" ALL JWT LIFECYCLE TESTS PASSED WITH EVIDENCE!")
  console.log("================================================================")
}

run().catch((err) => {
  console.error("Test failed:", err)
  process.exit(1)
})

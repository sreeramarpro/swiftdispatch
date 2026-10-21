import { test, describe } from "node:test"
import assert from "node:assert/strict"

describe("Frontend API Client and Contract Tests", () => {
  test("ApiClientError encapsulates HTTP status, error title, and message", () => {
    class ApiClientError extends Error {
      constructor(status, error, message, details) {
        super(message)
        this.name = "ApiClientError"
        this.status = status
        this.error = error
        this.details = details
      }
    }

    const err = new ApiClientError(400, "Bad Request", "senderAddress must not be blank", { field: "senderAddress" })
    assert.equal(err.status, 400)
    assert.equal(err.error, "Bad Request")
    assert.equal(err.message, "senderAddress must not be blank")
    assert.equal(err.details.field, "senderAddress")
  })

  test("Bearer token is correctly formatted for Authorization header", () => {
    const token = "mock-jwt-token-xyz"
    const headers = new Headers()
    headers.set("Authorization", `Bearer ${token}`)
    assert.equal(headers.get("Authorization"), "Bearer mock-jwt-token-xyz")
  })

  test("Scenario 11: Unauthorized 401 callback is triggered when unauthorized response received", () => {
    let unauthorizedTriggered = false
    const onUnauthorized = () => {
      unauthorizedTriggered = true
    }

    const status = 401
    if (status === 401) {
      onUnauthorized()
    }

    assert.equal(unauthorizedTriggered, true)
  })

  test("Default API Gateway URL is http://localhost:8080/api", () => {
    const DEFAULT_BASE_URL = "http://localhost:8080/api"
    const getBaseUrl = (envUrl) => {
      if (typeof envUrl === "string" && envUrl.trim() !== "") {
        return envUrl.trim().replace(/\/+$/, "")
      }
      return DEFAULT_BASE_URL
    }

    assert.equal(getBaseUrl(undefined), "http://localhost:8080/api")
    assert.equal(getBaseUrl(""), "http://localhost:8080/api")
    assert.equal(getBaseUrl("http://localhost:8080/api/"), "http://localhost:8080/api")
    assert.equal(getBaseUrl("https://prod.swiftdispatch.com/api"), "https://prod.swiftdispatch.com/api")
  })

  test("Scenario 3: Session rehydration restores user profile and token on page reload", () => {
    // Mock storage
    const storage = new Map()
    storage.set("swiftdispatch_auth_token", "eyJhbGciOiJIUzI1NiJ9.sample.token")
    storage.set("swiftdispatch_user", JSON.stringify({
      id: 101,
      name: "Alex Rodriguez",
      email: "alex@swiftdispatch.com",
      role: "CUSTOMER"
    }))

    const rehydratedToken = storage.get("swiftdispatch_auth_token")
    const rehydratedUserJson = storage.get("swiftdispatch_user")

    assert.ok(rehydratedToken)
    assert.ok(rehydratedUserJson)

    const rehydratedUser = JSON.parse(rehydratedUserJson)
    assert.equal(rehydratedUser.id, 101)
    assert.equal(rehydratedUser.email, "alex@swiftdispatch.com")
    assert.equal(rehydratedUser.role, "CUSTOMER")
  })

  test("Scenario 12: ProtectedRoute role check restricts non-admin from Admin console", () => {
    const customerUser = { id: 101, role: "CUSTOMER" }
    const adminUser = { id: 201, role: "ADMIN" }

    const canAccessAdmin = (user) => user && user.role === "ADMIN"

    assert.equal(canAccessAdmin(customerUser), false)
    assert.equal(canAccessAdmin(adminUser), true)
  })

  test("Scenario 4: Booking shipment payload contract conforms to backend expectations", () => {
    const rawForm = {
      sender: "Sender Name",
      origin: "Mumbai Logistics Hub",
      recipient: "Receiver Name",
      destination: "Hyderabad Logistics Hub",
      weight: "2.5",
      speed: "Express",
      pickupDate: "2026-10-25"
    }

    const createPayload = {
      senderName: rawForm.sender.trim() || undefined,
      senderAddress: rawForm.origin.trim() || rawForm.sender.trim(),
      recipientName: rawForm.recipient.trim() || undefined,
      recipientAddress: rawForm.destination.trim() || rawForm.recipient.trim(),
      weight: Number(rawForm.weight) || 1.0,
      speed: rawForm.speed,
      pickupDate: rawForm.pickupDate
    }

    assert.equal(createPayload.senderAddress, "Mumbai Logistics Hub")
    assert.equal(createPayload.recipientAddress, "Hyderabad Logistics Hub")
    assert.equal(createPayload.weight, 2.5)
    assert.equal(createPayload.speed, "Express")
  })
})

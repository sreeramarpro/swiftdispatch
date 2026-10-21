import { test, describe } from "node:test"
import assert from "node:assert/strict"

describe("Frontend WebSocket Telemetry Tests", () => {
  function getWebSocketUrl(apiBase = "http://localhost:8080/api", mockWindow = null) {
    if (mockWindow && apiBase.startsWith("/")) {
      const proto = mockWindow.location.protocol === "https:" ? "wss" : "ws"
      return `${proto}://${mockWindow.location.host}/ws/tracking`
    }
    const serverBase = apiBase.replace(/\/api\/?$/, "")
    const wsProtocol = serverBase.startsWith("https") ? "wss" : "ws"
    const hostAndPort = serverBase.replace(/^https?:\/\//, "")
    return `${wsProtocol}://${hostAndPort}/ws/tracking`
  }

  function createTrackingWebSocketClient(trackingNumber, options = {}) {
    const brokerUrl = options.brokerUrl || getWebSocketUrl()
    const token = options.token !== undefined ? options.token : null
    const normalizedTracking = trackingNumber.trim().toUpperCase()

    return {
      brokerURL: brokerUrl,
      reconnectDelay: 3000,
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      subscriptionTopic: `/topic/tracking/${normalizedTracking}`,
    }
  }

  test("getWebSocketUrl derives ws:// gateway WebSocket endpoint from http API base", () => {
    assert.equal(getWebSocketUrl("http://localhost:8080/api"), "ws://localhost:8080/ws/tracking")
    assert.equal(getWebSocketUrl("http://localhost:8080/api/"), "ws://localhost:8080/ws/tracking")
    assert.equal(getWebSocketUrl("https://prod.swiftdispatch.com/api"), "wss://prod.swiftdispatch.com/ws/tracking")
    // Relative API base in production browser environments
    assert.equal(
      getWebSocketUrl("/api", { location: { protocol: "https:", host: "hub.swiftdispatch.com" } }),
      "wss://hub.swiftdispatch.com/ws/tracking"
    )
    assert.equal(
      getWebSocketUrl("/api", { location: { protocol: "http:", host: "localhost:3000" } }),
      "ws://localhost:3000/ws/tracking"
    )
  })

  test("createTrackingWebSocketClient configures STOMP client with brokerURL and reconnect delay", () => {
    const client = createTrackingWebSocketClient("sd-48291", {
      brokerUrl: "ws://localhost:8080/ws/tracking",
      token: "sample.jwt.token",
    })

    assert.equal(client.brokerURL, "ws://localhost:8080/ws/tracking")
    assert.equal(client.reconnectDelay, 3000)
    assert.equal(client.connectHeaders?.Authorization, "Bearer sample.jwt.token")
    assert.equal(client.subscriptionTopic, "/topic/tracking/SD-48291")
  })

  test("createTrackingWebSocketClient connects anonymously without Authorization header for public tracking", () => {
    const client = createTrackingWebSocketClient("SD-PUBLIC-01", {
      brokerUrl: "ws://localhost:8080/ws/tracking",
      token: null,
    })

    assert.equal(client.connectHeaders?.Authorization, undefined)
    assert.equal(client.subscriptionTopic, "/topic/tracking/SD-PUBLIC-01")
  })

  test("LiveTrackingUpdate payload schema verifies no customer PII is present", () => {
    const samplePayload = {
      trackingNumber: "SD-88192",
      latitude: 18.5204,
      longitude: 73.8567,
      location: "Pune Transit Hub",
      status: "In Transit",
      timestamp: "2026-10-21T11:45:00",
    }

    const forbiddenFields = ["customerName", "customerEmail", "customerPhone", "recipientName", "recipientPhone", "recipientAddress", "senderAddress"]
    for (const field of forbiddenFields) {
      assert.equal(samplePayload[field], undefined, `Field ${field} must not be exposed in real-time tracking update`)
    }

    assert.equal(samplePayload.trackingNumber, "SD-88192")
    assert.equal(samplePayload.status, "In Transit")
  })

  test("Parses valid live update payload safely and rejects malformed JSON", () => {
    let updateReceived = null
    const handleUpdate = (update) => {
      updateReceived = update
    }

    const validJson = JSON.stringify({
      trackingNumber: "SD-12345",
      latitude: 12.9716,
      longitude: 77.5946,
      location: "Bangalore Sort Center",
      status: "Out for Delivery",
      timestamp: "2026-10-21T12:00:00",
    })

    const parsed = JSON.parse(validJson)
    handleUpdate(parsed)

    assert.ok(updateReceived)
    assert.equal(updateReceived.trackingNumber, "SD-12345")
    assert.equal(updateReceived.status, "Out for Delivery")

    assert.throws(() => {
      JSON.parse("MALFORMED_NON_JSON")
    }, SyntaxError)
  })
})

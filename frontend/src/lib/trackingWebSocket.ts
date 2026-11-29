/**
 * trackingWebSocket.ts — STUBBED
 *
 * The current backend does not expose a WebSocket / STOMP endpoint.
 * All exports are kept as no-ops so existing imports compile without errors.
 */

export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "disconnected"

export interface LiveTrackingUpdate {
  trackingNumber: string
  latitude: number | null
  longitude: number | null
  location: string
  status: string
  timestamp: string
}

/**
 * React hook — always returns "disconnected" (no-op stub).
 */
export function useTrackingStream(
  _trackingNumber: string | null | undefined,
  _onUpdate?: (update: LiveTrackingUpdate) => void,
) {
  return {
    connectionStatus: "disconnected" as ConnectionStatus,
    lastUpdateReceived: null as Date | null,
  }
}

import { Client, type IMessage } from "@stomp/stompjs"
import { useEffect, useRef, useState, useCallback } from "react"
import { getStoredToken } from "./apiClient"
import type { ShipmentStatus } from "../types/api"

export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "disconnected"

export interface LiveTrackingUpdate {
  trackingNumber: string
  latitude: number | null
  longitude: number | null
  location: string
  status: ShipmentStatus
  timestamp: string
}

export function getWebSocketUrl(): string {
  const envWs = (import.meta as unknown as { env?: { VITE_WS_URL?: string } }).env?.VITE_WS_URL
  if (envWs) {
    return envWs
  }

  const envApi = (import.meta as unknown as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL
  const apiBase = envApi && envApi.trim() !== "" ? envApi : "http://localhost:8080/api"

  if (typeof window !== "undefined" && apiBase.startsWith("/")) {
    const proto = window.location.protocol === "https:" ? "wss" : "ws"
    return `${proto}://${window.location.host}/ws/tracking`
  }

  // Strip trailing /api
  const serverBase = apiBase.replace(/\/api\/?$/, "")
  const wsProtocol = serverBase.startsWith("https") ? "wss" : "ws"
  const hostAndPort = serverBase.replace(/^https?:\/\//, "")

  return `${wsProtocol}://${hostAndPort}/ws/tracking`
}

export interface TrackingClientOptions {
  brokerUrl?: string
  token?: string | null
  onUpdate?: (update: LiveTrackingUpdate) => void
  onStatusChange?: (status: ConnectionStatus) => void
}

/**
 * Creates a bounded, reconnect-safe STOMP client over WebSocket.
 */
export function createTrackingWebSocketClient(
  trackingNumber: string,
  options: TrackingClientOptions = {}
): Client {
  const brokerUrl = options.brokerUrl || getWebSocketUrl()
  const token = options.token !== undefined ? options.token : getStoredToken()

  const normalizedTracking = trackingNumber.trim().toUpperCase()

  const client = new Client({
    brokerURL: brokerUrl,
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    debug: () => {
      // Keep console clean in production
    },
  })

  client.onConnect = () => {
    options.onStatusChange?.("live")

    if (normalizedTracking) {
      client.subscribe(`/topic/tracking/${normalizedTracking}`, (message: IMessage) => {
        try {
          const payload = JSON.parse(message.body) as LiveTrackingUpdate
          if (payload && payload.trackingNumber) {
            options.onUpdate?.(payload)
          }
        } catch {
          // Ignore malformed message payloads safely
        }
      })
    }
  }

  client.onDisconnect = () => {
    options.onStatusChange?.("disconnected")
  }

  client.onStompError = () => {
    options.onStatusChange?.("reconnecting")
  }

  client.onWebSocketClose = () => {
    options.onStatusChange?.("reconnecting")
  }

  return client
}

/**
 * React hook to manage live tracking stream for a shipment.
 */
export function useTrackingStream(
  trackingNumber: string | null | undefined,
  onUpdate?: (update: LiveTrackingUpdate) => void
) {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("disconnected")
  const [lastUpdateReceived, setLastUpdateReceived] = useState<Date | null>(null)
  const clientRef = useRef<Client | null>(null)
  const onUpdateRef = useRef(onUpdate)

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  const handleUpdate = useCallback((update: LiveTrackingUpdate) => {
    setLastUpdateReceived(new Date())
    onUpdateRef.current?.(update)
  }, [])

  useEffect(() => {
    const trimmed = trackingNumber ? trackingNumber.trim().toUpperCase() : ""
    if (!trimmed) {
      setConnectionStatus("disconnected")
      return
    }

    setConnectionStatus("connecting")

    const client = createTrackingWebSocketClient(trimmed, {
      onUpdate: handleUpdate,
      onStatusChange: (status) => {
        setConnectionStatus(status)
      },
    })

    clientRef.current = client

    try {
      client.activate()
    } catch {
      setConnectionStatus("disconnected")
    }

    return () => {
      try {
        client.deactivate()
      } catch {
        // Clean disconnect
      }
      clientRef.current = null
      setConnectionStatus("disconnected")
    }
  }, [trackingNumber, handleUpdate])

  return {
    connectionStatus,
    lastUpdateReceived,
  }
}

import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  ArrowLeft,
  Check,
  Clock3,
  MapPin,
  Package,
  Search,
  Truck,
} from "lucide-react"
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet"
import "leaflet/dist/leaflet.css"

import { trackingApi } from "../lib/trackingApi"
import { useTrackingStream, type LiveTrackingUpdate } from "../lib/trackingWebSocket"
import type { PublicTrackingResponse, ShipmentStatus, TrackingEventResponse } from "../types/api"

const KNOWN_COORDINATES: Record<string, [number, number]> = {
  mumbai: [19.076, 72.8777],
  hyderabad: [17.385, 78.4867],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  pune: [18.5204, 73.8567],
  delhi: [28.6139, 77.209],
  jaipur: [26.9124, 75.7873],
  kolkata: [22.5726, 88.3639],
  kochi: [9.9312, 76.2673],
  ahmedabad: [23.0225, 72.5714],
}

function resolveCoordinates(locationText?: string): [number, number] | null {
  if (!locationText) return null

  // Check for explicit "lat, lng" format
  const coordMatch = locationText.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/)
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1])
    const lng = parseFloat(coordMatch[2])
    if (!isNaN(lat) && !isNaN(lng)) {
      return [lat, lng]
    }
  }

  // Check known city names
  const lower = locationText.toLowerCase()
  for (const [city, coords] of Object.entries(KNOWN_COORDINATES)) {
    if (lower.includes(city)) {
      return coords
    }
  }

  return null
}

export default function TrackShipment() {
  const [searchParams] = useSearchParams()

  const initialTrackingNumber =
    searchParams.get("shipment")?.toUpperCase() || ""

  const [searchValue, setSearchValue] = useState(initialTrackingNumber)
  const [trackingNumber, setTrackingNumber] = useState(initialTrackingNumber)

  const [trackingData, setTrackingData] = useState<PublicTrackingResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let mounted = true

    async function loadTracking() {
      if (!trackingNumber.trim()) {
        setTrackingData(null)
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError("")

        const result = await trackingApi.getPublicTracking(trackingNumber.trim())
        if (mounted) {
          setTrackingData(result)
        }
      } catch (err: unknown) {
        if (mounted) {
          setTrackingData(null)
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load shipment tracking from gateway.",
          )
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    loadTracking()

    return () => {
      mounted = false
    }
  }, [trackingNumber])

  const handleLiveUpdate = useCallback((update: LiveTrackingUpdate) => {
    setTrackingData((prev) => {
      if (!prev || prev.trackingNumber.toUpperCase() !== update.trackingNumber.toUpperCase()) {
        return prev
      }

      const existingEvents = prev.events || []
      const newEvent: TrackingEventResponse = {
        id: Date.now(),
        trackingNumber: update.trackingNumber,
        status: update.status,
        location: update.location,
        timestamp: update.timestamp,
      }

      return {
        ...prev,
        status: update.status,
        currentLocation: update.location,
        latitude: update.latitude ?? prev.latitude,
        longitude: update.longitude ?? prev.longitude,
        lastUpdated: update.timestamp,
        events: [newEvent, ...existingEvents],
      }
    })
  }, [])

  const { connectionStatus, lastUpdateReceived } = useTrackingStream(
    trackingNumber,
    handleLiveUpdate
  )

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const value = searchValue.trim().toUpperCase()
    if (value) {
      setTrackingNumber(value)
    }
  }

  const statusProgress = useMemo(() => {
    if (!trackingData) return 0
    switch (trackingData.status) {
      case "Delivered":
        return 100
      case "Out for Delivery":
        return 85
      case "In Transit":
        return 55
      case "Processing":
        return 20
      case "Cancelled":
        return 0
      default:
        return 15
    }
  }, [trackingData])

  const mapPoints = useMemo(() => {
    if (!trackingData) return []
    const points: { coord: [number, number]; label: string }[] = []

    // Extract from events in chronological order (events from backend are reverse-chronological)
    const chronologicalEvents = [...(trackingData.events || [])].reverse()

    for (const ev of chronologicalEvents) {
      const coord = resolveCoordinates(ev.location)
      if (coord) {
        points.push({ coord, label: ev.location })
      }
    }

    // Direct GPS coordinates if provided by courier telemetry
    if (trackingData.latitude != null && trackingData.longitude != null) {
      const liveCoord: [number, number] = [trackingData.latitude, trackingData.longitude]
      // Replace or append latest point
      const alreadyIncluded = points.some(
        (p) => Math.abs(p.coord[0] - liveCoord[0]) < 0.001 && Math.abs(p.coord[1] - liveCoord[1]) < 0.001
      )
      if (!alreadyIncluded) {
        points.push({
          coord: liveCoord,
          label: trackingData.currentLocation || "Live Courier Position",
        })
      }
    } else if (points.length === 0 && trackingData.currentLocation) {
      const currentCoord = resolveCoordinates(trackingData.currentLocation)
      if (currentCoord) {
        points.push({
          coord: currentCoord,
          label: trackingData.currentLocation,
        })
      }
    }

    return points
  }, [trackingData])

  const statusClass = (status: ShipmentStatus) => {
    switch (status) {
      case "Delivered":
        return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
      case "Out for Delivery":
        return "border-orange-500/20 bg-orange-500/10 text-orange-400"
      case "In Transit":
        return "border-blue-500/20 bg-blue-500/10 text-blue-400"
      case "Cancelled":
        return "border-red-500/20 bg-red-500/10 text-red-400"
      default:
        return "border-violet-500/20 bg-violet-500/10 text-violet-400"
    }
  }

  const formatTimestamp = (val?: string) => {
    if (!val) return "Pending"
    try {
      const d = new Date(val)
      if (isNaN(d.getTime())) {
        return val
      }
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return val
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          to="/shipments"
          className="mb-3 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to shipments
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-400">Public telemetry</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
              Track your shipment
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time delivery visibility from pickup to destination.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full gap-2 lg:w-[380px]">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Enter tracking number (e.g. SD-48291)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-500"
            >
              Track
            </button>
          </form>
        </div>
      </div>

      {loading && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
            <p className="mt-4 text-sm text-slate-400">Fetching live tracking telemetry...</p>
          </div>
        </div>
      )}

      {!loading && !trackingData && !error && !trackingNumber && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900">
              <Search className="h-7 w-7 text-blue-400" />
            </div>
            <h2 className="mt-5 text-xl font-semibold text-white">Enter a tracking number</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Enter any valid SwiftDispatch tracking number (format <span className="font-mono text-slate-300">SD-xxxxx</span>) to inspect live telemetry.
            </p>
          </div>
        </div>
      )}

      {!loading && (error || (!trackingData && trackingNumber)) && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="w-full max-w-md text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900">
              <Package className="h-7 w-7 text-slate-500" />
            </div>

            <h2 className="mt-5 text-2xl font-semibold text-white">Shipment not found</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              We couldn't locate active tracking telemetry for{" "}
              <span className="font-mono font-medium text-slate-200">{trackingNumber}</span>.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {error || "Please verify the tracking number and try again."}
            </p>

            <Link
              to="/shipments"
              className="mt-6 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to shipments
            </Link>
          </div>
        </div>
      )}

      {/* Main tracking area */}
      {!loading && trackingData && (
        <>
          <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
            {/* Map */}
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
              <div className="border-b border-slate-800 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Tracking number
                    </p>
                    <h2 className="mt-1 font-mono text-xl font-semibold text-white">
                      {trackingData.trackingNumber}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Live Telemetry Channel Pill */}
                    <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs">
                      <span className="relative flex h-2 w-2">
                        {connectionStatus === "live" && (
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        )}
                        <span
                          className={`relative inline-flex h-2 w-2 rounded-full ${
                            connectionStatus === "live"
                              ? "bg-emerald-500"
                              : connectionStatus === "connecting"
                              ? "bg-amber-400 animate-pulse"
                              : connectionStatus === "reconnecting"
                              ? "bg-amber-400"
                              : "bg-slate-500"
                          }`}
                        />
                      </span>
                      <span className="font-medium text-slate-300">
                        {connectionStatus === "live"
                          ? "Live Telemetry"
                          : connectionStatus === "connecting"
                          ? "Connecting Stream..."
                          : connectionStatus === "reconnecting"
                          ? "Reconnecting..."
                          : "Offline Stream"}
                      </span>
                      {lastUpdateReceived && connectionStatus === "live" && (
                        <span className="text-[10px] text-slate-500">
                          • {lastUpdateReceived.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${statusClass(
                        trackingData.status,
                      )}`}
                    >
                      {trackingData.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Current Checkpoint</p>
                  <p className="mt-1 font-medium text-white">
                    {trackingData.currentLocation || trackingData.location || "Origin Logistics Hub"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Estimated Arrival (ETA)</p>
                  <p className="mt-1 font-medium text-white">
                    {trackingData.eta ? formatTimestamp(trackingData.eta) : "In transit schedule pending"}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Delivery progress</span>
                  <span className="font-medium text-white">{statusProgress}%</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-700"
                    style={{ width: `${statusProgress}%` }}
                  />
                </div>
              </div>

              {/* Leaflet Map / Graceful Fallback */}
              <div className="h-[420px] w-full">
                {mapPoints.length > 0 ? (
                  <MapContainer
                    {...({ center: mapPoints[mapPoints.length - 1].coord } as any)}
                    zoom={mapPoints.length > 1 ? 6 : 9}
                    scrollWheelZoom={false}
                    className="h-full w-full"
                  >
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

                    {mapPoints.length > 1 && (
                      <Polyline
                        positions={mapPoints.map((p) => p.coord)}
                        pathOptions={{ color: "#3b82f6", weight: 5 }}
                      />
                    )}

                    {mapPoints.map((pt, idx) => (
                      <CircleMarker
                        key={`${pt.label}-${idx}`}
                        center={pt.coord}
                        pathOptions={{
                          color: "#ffffff",
                          fillColor:
                            idx === mapPoints.length - 1 ? "#10b981" : "#3b82f6",
                          fillOpacity: 1,
                        }}
                      >
                        <Popup>{pt.label}</Popup>
                      </CircleMarker>
                    ))}
                  </MapContainer>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900/40 p-6 text-center">
                    <MapPin className="h-10 w-10 text-slate-600" />
                    <h3 className="mt-3 text-sm font-semibold text-slate-300">
                      Geographic Map Telemetry Pending
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
                      Coordinates have not yet been logged for "{trackingData.currentLocation || "this checkpoint"}". Real-time GPS markers will populate as checkpoints are scanned by couriers.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Timeline */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Live status
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-white">
                    Delivery timeline
                  </h2>
                </div>

                <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-2">
                  <Clock3 className="h-5 w-5 text-blue-400" />
                </div>
              </div>

              <div className="mt-7">
                {(!trackingData.events || trackingData.events.length === 0) ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Initial tracking registered. Real-time courier scan events will appear here as the package progresses.
                  </div>
                ) : (
                  trackingData.events.map((item, index) => {
                    const isLatest = index === 0
                    return (
                      <div key={item.id} className="relative flex gap-4">
                        {index < trackingData.events.length - 1 && (
                          <div className="absolute left-[11px] top-7 h-[calc(100%-4px)] w-px bg-slate-800" />
                        )}

                        <div
                          className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            isLatest
                              ? "border-blue-400 bg-blue-500 text-white"
                              : "border-slate-700 bg-slate-900 text-slate-400"
                          }`}
                        >
                          {isLatest ? (
                            <Truck className="h-3 w-3" />
                          ) : (
                            <Check className="h-3 w-3" />
                          )}
                        </div>

                        <div className="pb-7">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`text-sm font-medium ${
                                isLatest ? "text-blue-400" : "text-white"
                              }`}
                            >
                              {item.status}
                            </p>
                            {isLatest && (
                              <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-400">
                                Latest checkpoint
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs text-slate-400">
                            {item.location}
                          </p>

                          <p className="mt-1 text-xs text-slate-600">
                            {formatTimestamp(item.timestamp)}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* Bottom telemetry summary cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
              <MapPin className="h-5 w-5 text-blue-400" />
              <p className="mt-4 text-xs text-slate-500">Current checkpoint</p>
              <p className="mt-1 text-sm font-medium text-white">
                {trackingData.currentLocation || "Location pending"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
              <Clock3 className="h-5 w-5 text-violet-400" />
              <p className="mt-4 text-xs text-slate-500">Estimated arrival</p>
              <p className="mt-1 text-sm font-medium text-white">
                {trackingData.eta ? formatTimestamp(trackingData.eta) : "In transit schedule pending"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
              <Package className="h-5 w-5 text-emerald-400" />
              <p className="mt-4 text-xs text-slate-500">Shipment status</p>
              <p className="mt-1 text-sm font-medium text-white">
                {trackingData.status}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

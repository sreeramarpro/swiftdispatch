import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  KeyRound,
  Layers,
  MapPin,
  Maximize2,
  Navigation,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react"
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

import { trackingApi } from "../lib/trackingApi"
import { shipmentApi } from "../lib/shipmentApi"
import { podApi } from "../lib/podApi"
import type { ShipmentResponse, TrackingEventResponse } from "../types/api"

const KNOWN_COORDINATES: Record<string, [number, number]> = {
  mumbai:         [19.0760, 72.8777],
  delhi:          [28.6139, 77.2090],
  bangalore:      [12.9716, 77.5946],
  bengaluru:      [12.9716, 77.5946],
  hyderabad:      [17.3850, 78.4867],
  chennai:        [13.0827, 80.2707],
  kolkata:        [22.5726, 88.3639],
  pune:           [18.5204, 73.8567],
  ahmedabad:      [23.0225, 72.5714],
  jaipur:         [26.9124, 75.7873],
  surat:          [21.1702, 72.8311],
  lucknow:        [26.8467, 80.9462],
  kanpur:         [26.4499, 80.3319],
  nagpur:         [21.1458, 79.0882],
  indore:         [22.7196, 75.8577],
  bhopal:         [23.2599, 77.4126],
  visakhapatnam:  [17.6868, 83.2185],
  patna:          [25.5941, 85.1376],
  vadodara:       [22.3072, 73.1812],
  coimbatore:     [11.0168, 76.9558],
  kochi:          [9.9312,  76.2673],
  chandigarh:     [30.7333, 76.7794],
  guwahati:       [26.1445, 91.7362],
  bhubaneswar:    [20.2961, 85.8245],
  dehradun:       [30.3165, 78.0322],
  varanasi:       [25.3176, 82.9739],
  amritsar:       [31.6340, 74.8723],
}

type MapTheme = "osm" | "streets" | "gray" | "satellite"

const MAP_TILES: Record<MapTheme, { name: string; url: string; attribution: string }> = {
  osm: {
    name: "OpenStreetMap",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  streets: {
    name: "ESRI Streets",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
  },
  gray: {
    name: "Clean Gray",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
  },
  satellite: {
    name: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
  },
}

function resolveCoordinates(
  locationText?: string,
  lat?: number | null,
  lng?: number | null,
): [number, number] | null {
  if (lat != null && lng != null && (lat !== 0 || lng !== 0)) {
    return [lat, lng]
  }
  if (!locationText) return null

  const coordMatch = locationText.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/)
  if (coordMatch) {
    const pLat = parseFloat(coordMatch[1])
    const pLng = parseFloat(coordMatch[2])
    if (!isNaN(pLat) && !isNaN(pLng)) return [pLat, pLng]
  }

  const lower = locationText.toLowerCase()
  for (const [city, coords] of Object.entries(KNOWN_COORDINATES)) {
    if (lower.includes(city)) return coords
  }
  return null
}

// Custom modern SVG/HTML pins for Leaflet
function createOriginIcon(label: string) {
  return L.divIcon({
    className: "custom-map-pin",
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -100%);">
        <div style="background:#1e3a1e; color:#a7f3d0; border:1px solid #34d399; font-family:monospace; font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; box-shadow:0 4px 8px rgba(0,0,0,0.4); white-space:nowrap; margin-bottom:3px; text-transform:uppercase;">
          ● Origin: ${label}
        </div>
        <div style="position:relative; width:22px; height:22px; display:flex; align-items:center; justify-content:center;">
          <div style="width:20px; height:20px; border-radius:50%; background:#059669; border:3px solid #ffffff; box-shadow:0 0 12px rgba(5,150,105,0.8);"></div>
        </div>
      </div>
    `,
    iconSize: [0, 0],
  })
}

function createActiveIcon(label: string) {
  return L.divIcon({
    className: "custom-map-pin",
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -100%);">
        <div style="background:#ea580c; color:#ffffff; border:1.5px solid #ffffff; font-family:monospace; font-size:10px; font-weight:800; padding:3px 8px; border-radius:4px; box-shadow:0 4px 12px rgba(234,88,12,0.5); white-space:nowrap; margin-bottom:4px; letter-spacing:0.05em;">
          🚚 LIVE: ${label}
        </div>
        <div style="position:relative; width:30px; height:30px; display:flex; align-items:center; justify-content:center;">
          <div style="position:absolute; width:30px; height:30px; border-radius:50%; background:#ea580c; opacity:0.5; animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
          <div style="position:relative; width:24px; height:24px; border-radius:50%; background:#16191d; border:3px solid #ea580c; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 10px rgba(0,0,0,0.5);">
            <div style="width:8px; height:8px; border-radius:50%; background:#ffffff;"></div>
          </div>
        </div>
      </div>
    `,
    iconSize: [0, 0],
  })
}

function createDestinationIcon(label: string) {
  return L.divIcon({
    className: "custom-map-pin",
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -100%);">
        <div style="background:#7c2d12; color:#fed7aa; border:1px solid #fb923c; font-family:monospace; font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; box-shadow:0 4px 8px rgba(0,0,0,0.4); white-space:nowrap; margin-bottom:3px; text-transform:uppercase;">
          ⚑ Target: ${label}
        </div>
        <div style="position:relative; width:22px; height:22px; display:flex; align-items:center; justify-content:center;">
          <div style="width:20px; height:20px; border-radius:50%; background:#ea580c; border:3px solid #ffffff; box-shadow:0 0 12px rgba(234,88,12,0.8);"></div>
        </div>
      </div>
    `,
    iconSize: [0, 0],
  })
}

function createCheckpointIcon(label?: string) {
  return L.divIcon({
    className: "custom-map-pin",
    html: `
      <div title="${label || "Checkpoint"}" style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -50%);">
        <div style="width:12px; height:12px; border-radius:50%; background:#16191d; border:2.5px solid #ea580c; box-shadow:0 0 6px rgba(0,0,0,0.4);"></div>
      </div>
    `,
    iconSize: [0, 0],
  })
}

function MapController({
  points,
  fitTrigger,
}: {
  points: [number, number][]
  fitTrigger: number
}) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (points.length === 1) {
        map.setView(points[0], 9)
      } else if (points.length > 1) {
        const bounds = L.latLngBounds(points)
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
      }
    }, 150)
    return () => clearTimeout(timer)
  }, [points, fitTrigger, map])

  return null
}

export default function TrackShipment() {
  const [searchParams] = useSearchParams()
  const initialTracking = searchParams.get("shipment")?.toUpperCase() || ""

  const [searchValue, setSearchValue] = useState(initialTracking)
  const [trackingNumber, setTrackingNumber] = useState(initialTracking)
  const [events, setEvents] = useState<TrackingEventResponse[]>([])
  const [shipment, setShipment] = useState<ShipmentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Customer Doorstep Delivery PIN State
  const [deliveryOtp, setDeliveryOtp] = useState<{
    active: boolean
    otpCode?: string
    expiresInSeconds?: number
    phone?: string
    receiverName?: string
  } | null>(null)
  const [otpTimer, setOtpTimer] = useState(0)
  const [generatingOtp, setGeneratingOtp] = useState(false)
  const [otpCopied, setOtpCopied] = useState(false)

  // Map theme & controls
  const [mapTheme, setMapTheme] = useState<MapTheme>("osm")
  const [fitTrigger, setFitTrigger] = useState(0)

  // OTP Timer countdown
  useEffect(() => {
    if (otpTimer <= 0) return
    const interval = setInterval(() => {
      setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(interval)
  }, [otpTimer])

  const handleRequestDeliveryPin = async () => {
    if (!trackingNumber) return
    setGeneratingOtp(true)
    try {
      const res = await podApi.sendOtp({
        trackingNumber,
        phone: shipment?.receiverPhone || "",
        receiverName: shipment?.receiverName || "Customer",
      })
      if (res && res.success) {
        setDeliveryOtp({
          active: true,
          otpCode: res.otpCode,
          expiresInSeconds: res.expiresInSeconds || 300,
          phone: res.phone,
          receiverName: res.receiverName,
        })
        setOtpTimer(res.expiresInSeconds || 300)
      }
    } catch {
      // non fatal
    } finally {
      setGeneratingOtp(false)
    }
  }

  const handleCopyOtp = () => {
    if (deliveryOtp?.otpCode) {
      navigator.clipboard.writeText(deliveryOtp.otpCode)
      setOtpCopied(true)
      setTimeout(() => setOtpCopied(false), 2000)
    }
  }

  const loadTracking = useCallback(async (tn: string) => {
    if (!tn.trim()) {
      setEvents([])
      setShipment(null)
      setDeliveryOtp(null)
      return
    }

    setLoading(true)
    setError("")

    try {
      const cleanTn = tn.trim().toUpperCase()

      const [eventsData, shipmentData] = await Promise.allSettled([
        trackingApi.getEvents(cleanTn),
        shipmentApi.getByTrackingNumber(cleanTn),
      ])

      let evList: TrackingEventResponse[] = []
      if (eventsData.status === "fulfilled" && Array.isArray(eventsData.value)) {
        evList = eventsData.value
      }

      let shp: ShipmentResponse | null = null
      if (shipmentData.status === "fulfilled" && shipmentData.value) {
        shp = shipmentData.value
        setShipment(shp)
      } else {
        setShipment(null)
      }

      // Check for active delivery PIN for customer
      podApi
        .getOtp(cleanTn)
        .then((res) => {
          if (res && res.active) {
            setDeliveryOtp(res)
            setOtpTimer(res.expiresInSeconds || 300)
          } else {
            setDeliveryOtp(null)
            setOtpTimer(0)
          }
        })
        .catch(() => {
          setDeliveryOtp(null)
        })

      // Synthesize initial booked checkpoint if no events exist yet
      if (evList.length === 0 && shp) {
        evList = [
          {
            id: 1,
            trackingNumber: shp.trackingNumber,
            status: shp.status || "BOOKED",
            location: shp.sourceCity || shp.pickupAddress || "Origin Hub",
            timestamp: shp.createdAt || new Date().toISOString(),
          },
        ]
      }

      // Ensure events are ordered chronologically ascending (oldest to newest)
      evList.sort((a, b) => {
        const tA = new Date(a.timestamp).getTime() || a.id || 0
        const tB = new Date(b.timestamp).getTime() || b.id || 0
        return tA - tB
      })

      setEvents(evList)

      if (evList.length === 0 && !shp) {
        setError(`No tracking records found for ${cleanTn}.`)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load tracking data.")
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTracking(trackingNumber)
  }, [trackingNumber, loadTracking])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const v = searchValue.trim().toUpperCase()
    if (v) setTrackingNumber(v)
  }

  const latestEvent = events[events.length - 1]
  const currentStatus = (
    shipment?.status === "DELIVERED"
      ? "DELIVERED"
      : latestEvent?.status || shipment?.status || "BOOKED"
  ).toUpperCase()

  const statusProgress = useMemo(() => {
    const s = currentStatus.replace(/[\s-]+/g, "_")
    if (s === "DELIVERED") return 100
    if (s === "OUT_FOR_DELIVERY") return 85
    if (s === "IN_TRANSIT") return 55
    if (s === "BOOKED" || s === "PROCESSING") return 25
    if (s === "CANCELLED") return 0
    return 30
  }, [currentStatus])

  // Map route points: Origin -> Checkpoints -> Destination
  const { mapPoints, routeLine } = useMemo(() => {
    const pts: {
      coord: [number, number]
      label: string
      city: string
      type: "origin" | "active" | "checkpoint" | "destination"
    }[] = []

    // 1. Origin point
    const originCity = shipment?.sourceCity || events[0]?.location || "Origin"
    const originCoord = resolveCoordinates(originCity)
    if (originCoord) {
      pts.push({
        coord: originCoord,
        label: `Origin: ${originCity}`,
        city: originCity,
        type: "origin",
      })
    }

    // 2. Intermediate & Active Checkpoints
    events.forEach((ev, idx) => {
      const c = resolveCoordinates(ev.location, ev.latitude, ev.longitude)
      if (c) {
        const last = pts[pts.length - 1]
        const isLatest = idx === events.length - 1
        if (!last || Math.abs(last.coord[0] - c[0]) > 0.05 || Math.abs(last.coord[1] - c[1]) > 0.05) {
          pts.push({
            coord: c,
            label: `${ev.status}: ${ev.location}`,
            city: ev.location,
            type: isLatest ? "active" : "checkpoint",
          })
        }
      }
    })

    // 3. Destination point
    const destCity = shipment?.destinationCity || shipment?.deliveryAddress || "Destination"
    const destCoord = resolveCoordinates(destCity)
    if (destCoord) {
      const last = pts[pts.length - 1]
      if (!last || Math.abs(last.coord[0] - destCoord[0]) > 0.05 || Math.abs(last.coord[1] - destCoord[1]) > 0.05) {
        pts.push({
          coord: destCoord,
          label: `Destination: ${destCity}`,
          city: destCity,
          type: "destination",
        })
      }
    }

    const route = pts.map((p) => p.coord)
    return { mapPoints: pts, routeLine: route }
  }, [events, shipment])

  const formatTimestamp = (val?: string) => {
    if (!val) return "Pending"
    try {
      const d = new Date(val)
      if (isNaN(d.getTime())) return val
      return d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return val
    }
  }

  const activeTileConfig = MAP_TILES[mapTheme]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          to="/shipments"
          className="mb-3 inline-flex items-center gap-1.5 font-mono text-xs text-neutral-500 transition hover:text-[#ea580c]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to shipments
        </Link>
        <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
              <span className="inline-block h-2 w-2 bg-[#ea580c]" /> ■ TRK-02 / HIGH-PRECISION TELEMETRY MAP
            </div>
            <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
              Track your shipment
            </h1>
            <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
              Vector road navigation, real-time waypoint radar, and checkpoint milestones.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full gap-2 lg:w-[420px]">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Enter tracking number (e.g. SD98124)"
                className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-4 text-xs font-mono text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#ea580c] px-4 font-mono text-xs font-semibold text-white transition hover:bg-[#c2410c]"
            >
              Track
            </button>
          </form>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
            <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">
              Querying tracking nodes & rendering map vector layer...
            </p>
          </div>
        </div>
      )}

      {/* Empty Search Prompt */}
      {!loading && !trackingNumber && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="w-full max-w-md rounded-md border border-[#e2dfd7] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-[#f4f3ef] border border-[#e2dfd7]">
              <Search className="h-6 w-6 text-[#ea580c]" />
            </div>
            <h2 className="mt-4 font-mono text-sm font-bold uppercase tracking-wider text-neutral-900">
              Enter a tracking number
            </h2>
            <p className="mt-2 text-xs leading-5 text-neutral-600">
              Enter a tracking code to view the live GPS route, delivery progress, and checkpoint history.
            </p>
          </div>
        </div>
      )}

      {/* Not Found */}
      {!loading && trackingNumber && events.length === 0 && !shipment && (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="w-full max-w-md rounded-md border border-[#e2dfd7] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-[#fff1eb] border border-[#fed7aa]">
              <Package className="h-6 w-6 text-[#c2410c]" />
            </div>
            <h2 className="mt-4 font-mono text-base font-bold uppercase tracking-wider text-neutral-900">
              Consignment Not Found
            </h2>
            <p className="mt-2 text-xs leading-5 text-neutral-600">
              No shipment registered with tracking number{" "}
              <span className="font-mono font-bold text-neutral-900">{trackingNumber}</span>.
            </p>
            <p className="mt-1 text-[11px] text-neutral-400">{error}</p>
            <Link
              to="/book"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#ea580c] hover:underline"
            >
              Book a new shipment →
            </Link>
          </div>
        </div>
      )}

      {/* Telemetry & Map Surface */}
      {!loading && (events.length > 0 || shipment) && (
        <div className="space-y-6">
          {/* Corridor Progress Header Card */}
          <div className="rounded-md border border-[#e2dfd7] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e2dfd7] pb-4">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Tracking Code
                </span>
                <h2 className="mt-1 font-mono text-2xl font-black text-[#16191d]">
                  {trackingNumber}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-1.5 font-mono text-xs font-semibold uppercase text-neutral-800">
                  <span className="h-2 w-2 rounded-full bg-[#ea580c] animate-ping" />
                  {currentStatus}
                </span>
                {shipment?.assignedAgentName && (
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#cbdac9] bg-[#ecf2ea] px-3 py-1.5 font-mono text-xs font-semibold text-[#2b4c2b]">
                    <Truck className="h-3.5 w-3.5" />
                    Agent: {shipment.assignedAgentName}
                  </span>
                )}
              </div>
            </div>

            {/* Corridor & Progress Line */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-lg sm:text-xl font-black uppercase tracking-tight text-[#16191d]">
                <div className="flex items-center gap-2">
                  <span className="text-[#059669]">●</span>
                  <span>{shipment?.sourceCity || events[0]?.location || "Origin"}</span>
                </div>
                <span className="font-mono text-xs font-normal text-neutral-400">
                  {shipment?.distanceKm ? `${shipment.distanceKm} km route` : "Road corridor"}
                </span>
                <div className="flex items-center gap-2">
                  <span>{shipment?.destinationCity || shipment?.deliveryAddress || "Destination"}</span>
                  <span className="text-[#ea580c]">⚑</span>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-[#e2dfd7]">
                <div
                  className="h-full bg-[#ea580c] transition-all duration-700"
                  style={{ width: `${statusProgress}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between font-mono text-xs text-neutral-500">
                <span>{statusProgress}% milestone completed</span>
                <span>{events.length} checkpoint{events.length !== 1 ? "s" : ""} recorded</span>
              </div>
            </div>
          </div>

          {/* Customer Doorstep Delivery Handover PIN Card */}
          {currentStatus !== "DELIVERED" && currentStatus !== "CANCELLED" && (
            <div className="rounded-lg border-2 border-[#ea580c]/30 bg-gradient-to-r from-[#fff7ed] via-white to-[#fff7ed] p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-orange-200/60 pb-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#ea580c] text-white">
                    <KeyRound className="h-4 w-4 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="font-mono text-xs font-black uppercase tracking-wider text-neutral-900">
                      Doorstep Delivery Handover PIN
                    </h3>
                    <p className="text-[11px] text-neutral-600">
                      Give this 6-digit PIN to your delivery agent upon arrival to verify and release your package.
                    </p>
                  </div>
                </div>

                {deliveryOtp?.active && otpTimer > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#ea580c] bg-orange-100/80 px-2.5 py-1 rounded">
                      ⏳ Expires in {Math.floor(otpTimer / 60)}:{String(otpTimer % 60).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      onClick={handleRequestDeliveryPin}
                      disabled={generatingOtp}
                      className="font-mono text-[11px] text-neutral-500 hover:text-neutral-900 underline"
                    >
                      Regenerate
                    </button>
                  </div>
                )}
              </div>

              {deliveryOtp?.active && deliveryOtp.otpCode && otpTimer > 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase font-bold text-neutral-500 mb-1.5">
                      Your 6-Digit Delivery Authorization PIN:
                    </p>
                    <div className="flex items-center gap-2">
                      {deliveryOtp.otpCode.split("").map((digit, i) => (
                        <div
                          key={i}
                          className="flex h-12 w-10 sm:h-14 sm:w-12 items-center justify-center rounded-lg border-2 border-[#ea580c] bg-white font-mono text-2xl font-black text-neutral-900 shadow-xs"
                        >
                          {digit}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleCopyOtp}
                        className="ml-2 inline-flex items-center gap-1.5 rounded-md border border-[#e2dfd7] bg-white px-3 py-2 font-mono text-xs font-semibold text-neutral-700 shadow-xs transition hover:border-[#ea580c] hover:bg-[#fff7ed]"
                      >
                        {otpCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" /> Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-neutral-500" /> Copy PIN
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-md border border-neutral-200 bg-white/80 p-3 max-w-xs text-[11px] text-neutral-600 space-y-1">
                    <p className="font-semibold text-neutral-900 flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Safe Handover Protocol
                    </p>
                    <p className="leading-relaxed">
                      Only share this PIN when the agent is physically at your doorstep with the consignment. The agent must enter this into their device to release the parcel.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-neutral-600">
                    A secure delivery PIN can be generated now so you're ready when the courier arrives at your location.
                  </p>
                  <button
                    type="button"
                    onClick={handleRequestDeliveryPin}
                    disabled={generatingOtp}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-bold text-white shadow-xs transition hover:bg-[#c2410c] disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {generatingOtp ? "Generating PIN..." : "Generate My Delivery PIN"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Delivered Status Card */}
          {currentStatus === "DELIVERED" && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50/80 p-4 shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-5 w-5 stroke-[3]" />
                </div>
                <div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-950">
                    Consignment Successfully Delivered
                  </h3>
                  <p className="text-[11px] text-emerald-700">
                    Doorstep handover confirmed & authenticated via recipient 6-digit PIN.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded">
                ✓ POD VERIFIED
              </span>
            </div>
          )}

          {/* Interactive Modern Map + Timeline */}
          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            {/* Map Container Card */}
            <div className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm flex flex-col">
              {/* Map Header with Tile Layer Selector & Fit View */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2dfd7] px-5 py-3 font-mono text-xs bg-[#fcfbf9]">
                <div className="flex items-center gap-2">
                  <Navigation className="h-3.5 w-3.5 text-[#ea580c]" />
                  <span className="font-bold uppercase text-neutral-900">HIGH-PRECISION ROUTE MAP</span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Theme Switcher */}
                  <div className="flex items-center rounded border border-[#e2dfd7] bg-white p-0.5 text-[10px]">
                    <span className="px-1.5 text-neutral-400 flex items-center gap-1">
                      <Layers className="h-3 w-3" />
                    </span>
                    {(["osm", "streets", "gray", "satellite"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setMapTheme(t)}
                        className={`rounded px-2 py-0.5 font-bold uppercase transition ${
                          mapTheme === t
                            ? "bg-[#16191d] text-white shadow-xs"
                            : "text-neutral-600 hover:text-neutral-900"
                        }`}
                      >
                        {t === "osm" ? "OSM" : t === "streets" ? "Streets" : t === "gray" ? "Gray" : "Satellite"}
                      </button>
                    ))}
                  </div>

                  {/* Re-center / Fit Button */}
                  <button
                    onClick={() => setFitTrigger((c) => c + 1)}
                    title="Fit route corridor in view"
                    className="inline-flex items-center gap-1 rounded border border-[#e2dfd7] bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-700 shadow-xs hover:border-[#ea580c] hover:text-[#ea580c] transition"
                  >
                    <Maximize2 className="h-3 w-3" /> Fit
                  </button>
                </div>
              </div>

              {/* Map Canvas Surface */}
              <div className="h-[480px] w-full relative z-0">
                {routeLine.length > 0 ? (
                  <MapContainer
                    {...({
                      center: routeLine[0],
                      zoom: 6,
                      scrollWheelZoom: true,
                      className: "h-full w-full",
                    } as any)}
                  >
                    <TileLayer
                      key={mapTheme}
                      {...({
                        attribution: activeTileConfig.attribution,
                        url: activeTileConfig.url,
                        maxZoom: 19,
                      } as any)}
                    />

                    {/* Auto-fitter */}
                    <MapController points={routeLine} fitTrigger={fitTrigger} />

                    {/* Glow Aura Route Line */}
                    {routeLine.length > 1 && (
                      <Polyline
                        {...({
                          positions: routeLine,
                          pathOptions: {
                            color: "#ea580c",
                            weight: 8,
                            opacity: 0.22,
                            lineCap: "round",
                            lineJoin: "round",
                          },
                        } as any)}
                      />
                    )}

                    {/* Crisp Route Line */}
                    {routeLine.length > 1 && (
                      <Polyline
                        {...({
                          positions: routeLine,
                          pathOptions: {
                            color: "#ea580c",
                            weight: 3.5,
                            opacity: 0.95,
                            dashArray: currentStatus === "DELIVERED" ? undefined : "8, 10",
                            lineCap: "round",
                            lineJoin: "round",
                          },
                        } as any)}
                      />
                    )}

                    {/* Custom HTML Pins for Waypoints */}
                    {mapPoints.map((pt, idx) => {
                      let icon: any
                      if (pt.type === "origin") {
                        icon = createOriginIcon(pt.city)
                      } else if (pt.type === "active") {
                        icon = createActiveIcon(pt.city)
                      } else if (pt.type === "destination") {
                        icon = createDestinationIcon(pt.city)
                      } else {
                        icon = createCheckpointIcon(pt.city)
                      }

                      return (
                        <Marker
                          key={`${pt.label}-${idx}`}
                          {...({
                            position: pt.coord,
                            icon,
                          } as any)}
                        >
                          <Popup>
                            <div className="font-mono text-xs p-1">
                              <p className="font-bold text-neutral-900">{pt.label}</p>
                              <p className="text-[10px] text-neutral-500 mt-0.5">
                                GPS: {pt.coord[0].toFixed(4)}, {pt.coord[1].toFixed(4)}
                              </p>
                            </div>
                          </Popup>
                        </Marker>
                      )
                    })}
                  </MapContainer>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#fcfbf9] p-6 text-center">
                    <MapPin className="h-10 w-10 text-neutral-400" />
                    <h3 className="mt-3 font-mono text-xs font-bold uppercase text-neutral-800">
                      Coordinates Pending
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-neutral-500">
                      Geographic waypoint will render as soon as the transit hub posts telemetry.
                    </p>
                  </div>
                )}

                {/* Floating Telemetry HUD Card inside Map */}
                {shipment && routeLine.length > 0 && (
                  <div className="absolute bottom-4 left-4 z-[400] rounded-md border border-neutral-800 bg-[#16191d]/90 p-3.5 text-white backdrop-blur-md shadow-xl font-mono text-xs max-w-xs">
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#ea580c] font-bold">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ea580c] animate-ping" />
                      Live Corridor Radar
                    </div>
                    <div className="mt-1 font-bold text-sm text-neutral-100 truncate">
                      {shipment.sourceCity} → {shipment.destinationCity}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-neutral-400 border-t border-neutral-700/60 pt-2">
                      <div>
                        DISTANCE: <strong className="text-white">{shipment.distanceKm || "—"} km</strong>
                      </div>
                      <div>
                        STATUS: <strong className="text-[#ea580c]">{currentStatus}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Map Footer Legend */}
              <div className="border-t border-[#e2dfd7] bg-[#fcfbf9] px-5 py-2.5 flex flex-wrap items-center justify-between text-xs font-mono gap-2">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" /> Origin Hub
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ea580c] animate-pulse" /> Active Transit Node
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#c2410c]" /> Final Destination
                  </span>
                </div>
                <span className="text-[10px] text-neutral-400">OpenStreetMap / ESRI ArcGIS (Keyless)</span>
              </div>
            </div>

            {/* Checkpoints Timeline */}
            <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#ea580c]" />
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                      Milestone Log
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-neutral-400">
                    {events.length} EVENTS
                  </span>
                </div>

                <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {[...events].reverse().map((ev, idx) => {
                    const isLatest = idx === 0
                    return (
                      <div
                        key={ev.id || idx}
                        className={`rounded border p-3.5 transition ${
                          isLatest
                            ? "border-[#ea580c] bg-[#fff7ed]/50 shadow-xs"
                            : "border-[#e2dfd7] bg-[#fcfbf9]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] uppercase text-neutral-500">
                          <span className={isLatest ? "font-bold text-[#ea580c]" : ""}>
                            {formatTimestamp(ev.timestamp)}
                          </span>
                          {isLatest && (
                            <span className="rounded bg-[#ea580c] px-1.5 py-0.5 text-white font-bold">
                              LATEST
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-bold text-neutral-900">{ev.status}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-neutral-600 flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-neutral-400" />
                          {ev.location}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Consignment Details */}
              {shipment && (
                <div className="mt-4 rounded border border-[#e2dfd7] bg-[#fcfbf9] p-3 text-xs">
                  <p className="font-mono text-[10px] uppercase text-neutral-400 font-bold">
                    Consignment Data
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div>
                      <span className="text-neutral-500">Sender:</span> {shipment.senderName}
                    </div>
                    <div>
                      <span className="text-neutral-500">Receiver:</span> {shipment.receiverName}
                    </div>
                    <div>
                      <span className="text-neutral-500">Weight:</span> {shipment.weight} kg
                    </div>
                    <div>
                      <span className="text-neutral-500">Fare:</span> ₹{shipment.price || shipment.finalPrice || "—"}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  User,
} from "lucide-react"

import { useAuth } from "../context/AuthContext"
import { shipmentApi } from "../lib/shipmentApi"
import { trackingApi } from "../lib/trackingApi"
import type { ShipmentResponse } from "../types/api"

export default function AgentDeliveries() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [deliveries, setDeliveries] = useState<ShipmentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingTracking, setUpdatingTracking] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("ALL")

  const agentEmail = user?.email || ""

  const loadDeliveries = async () => {
    if (!agentEmail) return
    try {
      setLoading(true)
      setMessage(null)
      const data = await shipmentApi.getByAgent(agentEmail)
      setDeliveries(Array.isArray(data) ? data : [])
    } catch (err: unknown) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load assigned deliveries.",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDeliveries()
  }, [agentEmail])

  const handleUpdateStatus = async (
    trackingNumber: string,
    newStatus: string,
    location: string,
  ) => {
    try {
      setUpdatingTracking(trackingNumber)
      setMessage(null)

      await trackingApi.updateTracking({
        trackingNumber,
        status: newStatus,
        location,
      })

      // Update local state
      setDeliveries((prev) =>
        prev.map((s) => (s.trackingNumber === trackingNumber ? { ...s, status: newStatus } : s)),
      )

      setMessage({
        type: "success",
        text: `Shipment ${trackingNumber} status updated to ${newStatus}.`,
      })
    } catch (err: unknown) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update delivery milestone.",
      })
    } finally {
      setUpdatingTracking(null)
    }
  }

  const norm = (s?: string) => (s || "").toUpperCase().replace(/[\s-]+/g, "_")

  const stats = useMemo(() => {
    const total = deliveries.length
    const pending = deliveries.filter((d) => norm(d.status) === "BOOKED").length
    const inTransit = deliveries.filter((d) => norm(d.status) === "IN_TRANSIT").length
    const outForDelivery = deliveries.filter((d) => norm(d.status) === "OUT_FOR_DELIVERY").length
    const delivered = deliveries.filter((d) => norm(d.status) === "DELIVERED").length
    return { total, pending, inTransit, outForDelivery, delivered }
  }, [deliveries])

  const filteredDeliveries = useMemo(() => {
    if (statusFilter === "ALL") return deliveries
    return deliveries.filter((d) => norm(d.status) === statusFilter)
  }, [deliveries, statusFilter])

  const getStatusBadge = (status: string) => {
    const s = norm(status)
    switch (s) {
      case "IN_TRANSIT":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#cbdac9] bg-[#ecf2ea] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#2b4c2b] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#2b4c2b] animate-pulse" />
            In Transit
          </span>
        )
      case "OUT_FOR_DELIVERY":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#16191d] bg-[#16191d] px-2.5 py-1 font-mono text-[11px] font-semibold text-white uppercase">
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            Out for Delivery
          </span>
        )
      case "DELIVERED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#d8d5cb] bg-[#ebe9e1] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#4d515a] uppercase">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2b4c2b]" />
            Delivered
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#fed7aa] bg-[#fff7ed] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#c2410c] uppercase">
            <Clock className="h-3.5 w-3.5" />
            Assigned (Pending Pickup)
          </span>
        )
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" /> ■ AGT-01 / FIELD OPERATIONS
          </div>
          <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
            Assigned Deliveries
          </h1>
          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Active consignments dispatched to your delivery route:{" "}
            <span className="font-mono font-semibold text-neutral-900">{agentEmail}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadDeliveries}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d5cb] bg-white px-3.5 py-2 font-mono text-xs font-semibold text-[#16191d] shadow-sm transition hover:bg-[#f9f8f6] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-neutral-500 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/pod"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Proof of Delivery
          </Link>
        </div>
      </div>

      {/* Action Banner */}
      {message && (
        <div
          className={`flex items-center justify-between rounded-md p-3.5 font-mono text-xs ${
            message.type === "success"
              ? "border border-[#cbdac9] bg-[#ecf2ea] text-[#2b4c2b]"
              : "border border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="font-bold hover:underline">
            ✕
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Total Assigned Items
          </span>
          <div className="mt-2 text-3xl font-black text-[#16191d]">{stats.total}</div>
          <p className="mt-1 font-mono text-[10px] text-neutral-400">Total assigned to you</p>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Ready for Pickup
          </span>
          <div className="mt-2 text-3xl font-black text-[#ea580c]">{stats.pending}</div>
          <p className="mt-1 font-mono text-[10px] text-neutral-400">Pending origin dispatch</p>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Active in Transit
          </span>
          <div className="mt-2 text-3xl font-black text-[#2b4c2b]">
            {stats.inTransit + stats.outForDelivery}
          </div>
          <p className="mt-1 font-mono text-[10px] text-neutral-400">
            {stats.outForDelivery} out for last-mile delivery
          </p>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Completed Deliveries
          </span>
          <div className="mt-2 text-3xl font-black text-[#4d515a]">{stats.delivered}</div>
          <p className="mt-1 font-mono text-[10px] text-neutral-400">Successfully handed over</p>
        </div>
      </div>

      {/* Delivery Items List */}
      <div className="rounded-md border border-[#e2dfd7] bg-white shadow-sm overflow-hidden">
        {/* Sub-header & filter pills */}
        <div className="flex flex-col gap-3 border-b border-[#e2dfd7] p-5 sm:flex-row sm:items-center sm:justify-between bg-[#fcfbf9]">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#ea580c]" />
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              Assigned Consignment Pipeline
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["ALL", "BOOKED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`rounded px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition ${
                  statusFilter === f
                    ? "bg-[#16191d] text-white"
                    : "border border-[#e2dfd7] bg-white text-neutral-600 hover:bg-[#f9f8f6]"
                }`}
              >
                {f.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
            <p className="mt-4 font-mono text-xs text-neutral-500">Loading your deliveries...</p>
          </div>
        ) : filteredDeliveries.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="mx-auto h-12 w-12 text-neutral-400" />
            <h3 className="mt-3 font-mono text-sm font-bold uppercase text-neutral-800">
              No Deliveries Found
            </h3>
            <p className="mt-1 max-w-sm mx-auto text-xs text-neutral-500">
              {deliveries.length === 0
                ? "You currently have no shipments assigned to your agent account. The admin console will assign packages to you."
                : "No shipments match the selected status filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e2dfd7]">
            {filteredDeliveries.map((item) => {
              const currentNorm = norm(item.status)
              const isUpdating = updatingTracking === item.trackingNumber

              return (
                <div
                  key={item.id}
                  className="p-5 transition hover:bg-[#fcfbf9] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  {/* Left Column: Tracking and Route */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={`/track?shipment=${item.trackingNumber}`}
                        className="font-mono text-base font-black text-[#16191d] hover:text-[#ea580c] transition flex items-center gap-1.5"
                      >
                        {item.trackingNumber}
                        <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                      </Link>
                      {getStatusBadge(item.status)}
                    </div>

                    {/* Route Corridor */}
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-neutral-800">
                      <MapPin className="h-3.5 w-3.5 text-[#2b4c2b]" />
                      <span>{item.sourceCity || item.pickupAddress || "Origin"}</span>
                      <span className="text-neutral-400">→</span>
                      <MapPin className="h-3.5 w-3.5 text-[#ea580c]" />
                      <span>{item.destinationCity || item.deliveryAddress || "Destination"}</span>
                      {item.distanceKm && (
                        <span className="text-[10px] text-neutral-400">({item.distanceKm} km)</span>
                      )}
                    </div>

                    {/* Recipient Details */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600 font-mono">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 text-neutral-400" />
                        Receiver: <strong className="text-neutral-900">{item.receiverName}</strong>
                      </span>
                      {item.receiverPhone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3 text-neutral-400" />
                          {item.receiverPhone}
                        </span>
                      )}
                      <span>Weight: {item.weight} kg</span>
                      {item.price && <span>Fare: ₹{item.price}</span>}
                    </div>
                  </div>

                  {/* Right Column: Agent Action Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* View on Map */}
                    <Link
                      to={`/track?shipment=${item.trackingNumber}`}
                      className="rounded border border-[#e2dfd7] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-neutral-700 transition hover:bg-[#f9f8f6] flex items-center gap-1"
                    >
                      <Compass className="h-3.5 w-3.5" /> Map
                    </Link>

                    {/* Step 1: Start Transit */}
                    {currentNorm === "BOOKED" && (
                      <button
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateStatus(
                            item.trackingNumber,
                            "IN_TRANSIT",
                            item.sourceCity || "Origin Hub",
                          )
                        }
                        className="rounded bg-[#16191d] px-3.5 py-1.5 font-mono text-xs font-semibold text-white shadow-xs transition hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {isUpdating ? "Updating..." : "Pickup & Start Transit →"}
                      </button>
                    )}

                    {/* Step 2: Out for delivery */}
                    {currentNorm === "IN_TRANSIT" && (
                      <button
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateStatus(
                            item.trackingNumber,
                            "OUT_FOR_DELIVERY",
                            item.destinationCity || "Destination Hub",
                          )
                        }
                        className="rounded bg-[#ea580c] px-3.5 py-1.5 font-mono text-xs font-semibold text-white shadow-xs transition hover:bg-[#c2410c] disabled:opacity-50"
                      >
                        {isUpdating ? "Updating..." : "Mark Out for Delivery →"}
                      </button>
                    )}

                    {/* Step 3: Complete / POD */}
                    {currentNorm === "OUT_FOR_DELIVERY" && (
                      <button
                        onClick={() => navigate(`/pod?trackingNumber=${item.trackingNumber}`)}
                        className="rounded bg-[#2b4c2b] px-3.5 py-1.5 font-mono text-xs font-semibold text-white shadow-xs transition hover:bg-[#1f371f]"
                      >
                        Complete Delivery (POD) ✓
                      </button>
                    )}

                    {/* Finished */}
                    {currentNorm === "DELIVERED" && (
                      <span className="font-mono text-xs text-[#2b4c2b] font-semibold">
                        Delivery Completed
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

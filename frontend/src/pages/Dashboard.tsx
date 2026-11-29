import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  MapPin,
  Package,
  Plus,
  RefreshCw,
} from "lucide-react"
import { shipmentApi } from "../lib/shipmentApi"
import { useAuth } from "../context/AuthContext"
import type { ShipmentResponse } from "../types/api"

export default function Dashboard() {
  const { user } = useAuth()
  const [shipments, setShipments] = useState<ShipmentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadShipments = async () => {
    try {
      setLoading(true)
      setError("")
      const data = await shipmentApi.getAll()
      setShipments(data)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard data from backend.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShipments()
  }, [])

  const stats = useMemo(() => {
    const norm = (s?: string) => (s || "").toUpperCase().replace(/[\s-]+/g, "_")
    const total = shipments.length
    const active = shipments.filter(
      (s) => ["IN_TRANSIT", "OUT_FOR_DELIVERY", "BOOKED", "PROCESSING"].includes(norm(s.status)),
    ).length
    const inTransit = shipments.filter((s) => norm(s.status) === "IN_TRANSIT").length
    const outForDelivery = shipments.filter((s) => norm(s.status) === "OUT_FOR_DELIVERY").length
    const delivered = shipments.filter((s) => norm(s.status) === "DELIVERED").length
    const processing = shipments.filter((s) => ["BOOKED", "PROCESSING"].includes(norm(s.status))).length
    const exceptions = shipments.filter((s) => norm(s.status) === "CANCELLED").length

    const onTimeRate =
      total > 0
        ? Math.round(((total - exceptions) / total) * 100)
        : null

    const totalValue = shipments.reduce((sum, s) => sum + (Number(s.price) || Number(s.finalPrice) || 0), 0)

    return {
      total,
      active,
      inTransit,
      outForDelivery,
      delivered,
      processing,
      exceptions,
      onTimeRate,
      totalValue,
    }
  }, [shipments])

  const formatCurrency = (val: number) => {
    if (val >= 100000) {
      return `₹${(val / 100000).toFixed(2)}L`
    }
    return `₹${val.toLocaleString("en-IN")}`
  }

  const formatTimestamp = (val?: string) => {
    if (!val) return "Today"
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

  const getStatusBadge = (status: string) => {
    const s = (status || "").toUpperCase().replace(/[\s-]+/g, "_")
    switch (s) {
      case "IN_TRANSIT":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#cbdac9] bg-[#ecf2ea] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#2b4c2b] uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2b4c2b]" />
            In transit
          </span>
        )
      case "OUT_FOR_DELIVERY":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#16191d] bg-[#16191d] px-2 py-0.5 font-mono text-[11px] font-semibold text-white uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Out for delivery
          </span>
        )
      case "DELIVERED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#d8d5cb] bg-[#ebe9e1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4d515a] uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4d515a]" />
            Delivered
          </span>
        )
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#fed7aa] bg-[#fff1eb] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#c2410c] uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c2410c]" />
            Exception
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-dashed border-[#ea580c]/40 bg-[#fff7ed] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#ea580c] uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ea580c]" />
            {status || "Booked"}
          </span>
        )
    }
  }

  const exportManifest = () => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["TrackingID,Sender,Recipient,Status,RouteDistance,Fare"]
        .concat(
          shipments.map(
            (s) =>
              `"${s.trackingNumber}","${s.pickupAddress || s.senderAddress || ""}","${s.deliveryAddress || s.recipientAddress || ""}","${s.status}","${s.routeDistanceKm || ""}","${s.finalPrice || ""}"`,
          ),
        )
        .join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `SwiftDispatch_Manifest_${Date.now()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">
            Initializing telemetry stream...
          </p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-md rounded-md border border-[#e2dfd7] bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-8 w-8 text-[#ea580c]" />
          <h2 className="mt-3 font-mono text-sm font-bold uppercase tracking-wider text-neutral-900">
            Telemetry Offline
          </h2>
          <p className="mt-2 text-xs leading-5 text-neutral-600">{error}</p>
          <button
            onClick={loadShipments}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#16191d] px-4 py-2 font-mono text-xs font-semibold text-white transition hover:bg-neutral-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reconnect Gateway
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" />
            ■ OPS-01 / CONTROL SURFACE
          </div>

          <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
            Operations Dashboard
          </h1>

          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Live shift overview across active multimodal dispatch corridors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={exportManifest}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d5cb] bg-white px-3.5 py-2 text-xs font-semibold text-[#16191d] shadow-sm transition hover:bg-[#f9f8f6]"
          >
            <Download className="h-3.5 w-3.5 text-neutral-500" />
            Export
          </button>

          {user?.role === "AGENT" ? (
            <Link
              to="/agent-deliveries"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#16191d] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-neutral-800"
            >
              My Deliveries →
            </Link>
          ) : (
            <Link
              to="/book"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[3]" />
              Book shipment
            </Link>
          )}
        </div>
      </div>

      {/* KPI Metric Cards Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Active Shipments */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Active Shipments
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              {stats.active}
            </span>
            <span className="font-mono text-xs text-neutral-500">
              of {stats.total} total
            </span>
          </div>

          <div className="mt-4 flex gap-1">
            {[...Array(6)].map((_, i) => (
              <span
                key={i}
                className={`h-2 flex-1 rounded-sm ${
                  stats.total > 0 && i < Math.ceil((stats.active / stats.total) * 6)
                    ? "bg-[#ea580c]"
                    : "bg-[#e2dfd7]"
                }`}
              />
            ))}
          </div>
        </div>

        {/* On-Time Rate */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            On-Time Rate
          </span>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              {stats.onTimeRate !== null ? `${stats.onTimeRate.toFixed(1)}%` : "—"}
            </span>
          </div>

          <p className="mt-1 font-mono text-[10px] uppercase text-neutral-400">
            {stats.total > 0 ? "Target 95.0%" : "No consignments yet"}
          </p>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e2dfd7]">
            <div
              className="h-full bg-[#2b4c2b] transition-all"
              style={{ width: `${stats.onTimeRate ?? 0}%` }}
            />
          </div>
        </div>

        {/* Open Exceptions */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Open Exceptions
          </span>

          <div className="mt-3 flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-[#ea580c]" />
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              {stats.exceptions}
            </span>
          </div>

          <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-neutral-500">
            {stats.exceptions === 0 ? "0 System Alerts" : `${stats.exceptions} Shipment Exceptions`}
          </p>
        </div>

        {/* Freight Value in Motion */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Total Freight Billed
          </span>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              {formatCurrency(stats.totalValue)}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#e2dfd7] pt-2 font-mono text-[10px] uppercase text-neutral-500">
            <span>Delivered: {stats.delivered}</span>
            <span>Active: {stats.active}</span>
            <span>Total: {stats.total}</span>
          </div>
        </div>
      </div>

      {/* Shipment Activity Table (T-01) */}
      <div className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#e2dfd7] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase text-[#ea580c]">
              T-01
            </span>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              Shipment Activity
            </h2>
          </div>

          <Link
            to="/shipments"
            className="flex items-center gap-1 font-mono text-xs font-semibold text-neutral-600 hover:text-[#ea580c] transition"
          >
            VIEW ALL →
          </Link>
        </div>

        {shipments.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-neutral-400" />
            <p className="mt-3 font-bold text-sm text-neutral-800">
              No shipments registered yet
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Book your first parcel delivery to initiate active dispatch tracking.
            </p>
            <Link
              to="/book"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Book shipment
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2dfd7] bg-[#f9f8f6] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-5 py-3">Tracking ID</th>
                  <th className="px-4 py-3">Customer / Recipient</th>
                  <th className="px-4 py-3">Route Schematic</th>
                  <th className="px-4 py-3">Carrier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">ETA</th>
                  <th className="px-5 py-3 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2dfd7]">
                {shipments.slice(0, 7).map((s) => (
                  <tr key={s.id} className="hover:bg-[#fcfbf9] transition">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/track?shipment=${s.trackingNumber}`}
                        className="font-mono font-bold text-[#16191d] hover:text-[#ea580c] transition"
                      >
                        {s.trackingNumber}
                      </Link>
                    </td>

                    <td className="px-4 py-3.5 font-medium text-neutral-800">
                      {s.recipientName || s.senderName || "Standard Consignment"}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-[11px] text-neutral-600">
                      <span className="font-semibold text-neutral-900">
                        {s.senderAddress?.split(" ")[0] || "Origin"}
                      </span>
                      <span className="mx-2 text-neutral-400">──◆──</span>
                      <span className="font-semibold text-neutral-900">
                        {s.recipientAddress?.split(" ")[0] || "Dest"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-neutral-600">
                      {s.assignedCourierName || "SwiftDispatch Fleet"}
                    </td>

                    <td className="px-4 py-3.5">
                      {getStatusBadge(s.status)}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-neutral-600">
                      {formatTimestamp(s.eta)}
                    </td>

                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-neutral-900">
                      ₹{s.finalPrice || "480"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Two Columns: Status Overview (C-01) & Exceptions (X-01) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Status Overview Card */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase text-[#ea580c]">
              C-01
            </span>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              Status Overview
            </h2>
          </div>

          {/* Segmented Distribution Bar */}
          <div className="mt-5 flex h-3 w-full overflow-hidden rounded-sm bg-[#e2dfd7]">
            {stats.total > 0 ? (
              <>
                <div
                  className="bg-[#2b4c2b] transition-all"
                  style={{ width: `${(stats.inTransit / stats.total) * 100}%` }}
                  title="In transit"
                />
                <div
                  className="bg-[#16191d] transition-all"
                  style={{ width: `${(stats.outForDelivery / stats.total) * 100}%` }}
                  title="Out for delivery"
                />
                <div
                  className="bg-[#d8d5cb] transition-all"
                  style={{ width: `${(stats.delivered / stats.total) * 100}%` }}
                  title="Delivered"
                />
                <div
                  className="bg-[#ea580c] transition-all"
                  style={{ width: `${(stats.exceptions / stats.total) * 100}%` }}
                  title="Exceptions"
                />
              </>
            ) : (
              <div className="w-full bg-[#e8e6df]" />
            )}
          </div>

          {/* Breakdown List */}
          <div className="mt-5 divide-y divide-[#e2dfd7] text-xs">
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-sm bg-[#2b4c2b]" />
                <span className="font-medium text-neutral-800">In transit</span>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span className="font-bold text-neutral-900">{stats.inTransit}</span>
                <span className="text-neutral-500">
                  {stats.total > 0 ? Math.round((stats.inTransit / stats.total) * 100) : 0}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-sm bg-[#16191d]" />
                <span className="font-medium text-neutral-800">Out for delivery</span>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span className="font-bold text-neutral-900">{stats.outForDelivery}</span>
                <span className="text-neutral-500">
                  {stats.total > 0 ? Math.round((stats.outForDelivery / stats.total) * 100) : 0}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-sm bg-[#d8d5cb]" />
                <span className="font-medium text-neutral-800">Delivered</span>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span className="font-bold text-neutral-900">{stats.delivered}</span>
                <span className="text-neutral-500">
                  {stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-sm bg-[#ea580c]" />
                <span className="font-medium text-neutral-800">Exceptions</span>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span className="font-bold text-neutral-900">{stats.exceptions}</span>
                <span className="text-neutral-500">
                  {stats.total > 0 ? Math.round((stats.exceptions / stats.total) * 100) : 0}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Exceptions Card */}
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase text-[#ea580c]">
                X-01
              </span>
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                Exceptions
              </h2>
            </div>

            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                stats.exceptions > 0
                  ? "border-[#fed7aa] bg-[#fff1eb] text-[#c2410c]"
                  : "border-[#cbdac9] bg-[#ecf2ea] text-[#2b4c2b]"
              }`}
            >
              {stats.exceptions > 0 ? `${stats.exceptions} Open` : "0 Open"}
            </span>
          </div>

          {stats.exceptions === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-md border border-dashed border-[#e2dfd7] bg-[#fcfbf9] p-7 text-center">
              <CheckCircle2 className="h-6 w-6 text-[#2b4c2b]" />
              <p className="mt-2 font-mono text-xs font-bold text-neutral-800">
                Zero Operational Exceptions
              </p>
              <p className="mt-1 text-[11px] text-neutral-500">
                All dispatches, waypoints, and transit nodes functioning normally.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {shipments
                .filter((s) => (s.status || "").toUpperCase() === "CANCELLED")
                .map((s) => (
                  <div key={s.id} className="border-l-2 border-[#ea580c] pl-3.5 py-1">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase text-neutral-500">
                      <span className="font-bold text-[#c2410c]">EX-{s.id} · CANCELLED</span>
                      <span>{formatTimestamp(s.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-neutral-900">
                      Consignment {s.trackingNumber} cancelled
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-neutral-600">
                      {s.sourceCity || s.pickupAddress} → {s.destinationCity || s.deliveryAddress}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Route & Delivery Overview (R-01) */}
      <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase text-[#ea580c]">
              R-01
            </span>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              Route & Delivery Overview
            </h2>
          </div>

          <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
            {shipments.length > 0 ? "SCHEMATIC · ACTIVE CORRIDORS" : "ZERO ACTIVE CORRIDORS"}
          </span>
        </div>

        {shipments.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-md border border-dashed border-[#e2dfd7] bg-[#fcfbf9] p-8 text-center">
            <MapPin className="h-6 w-6 text-neutral-400" />
            <p className="mt-2 font-mono text-xs font-bold text-neutral-800">
              No Transit Routes in Motion
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Corridor navigation links and active road schematics will generate here once shipments are booked.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {shipments.slice(0, 2).map((s) => (
              <div key={s.id} className="rounded border border-[#e2dfd7] bg-[#fcfbf9] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase text-neutral-500">
                  <span>{s.distanceKm ? `${s.distanceKm} km Route` : "Road Corridor"}</span>
                  <span className="font-bold text-neutral-900">{s.trackingNumber}</span>
                </div>

                <div className="mt-3 flex items-center justify-between text-base sm:text-lg font-black tracking-tight text-neutral-900">
                  <span>{(s.sourceCity || s.pickupAddress || "Origin").toUpperCase()}</span>
                  <div className="flex-1 mx-4 flex items-center">
                    <div className="h-0.5 flex-1 bg-neutral-300" />
                    <span className="mx-1 text-[#ea580c]">◆</span>
                    <div className="h-0.5 flex-1 bg-neutral-300" />
                  </div>
                  <span>{(s.destinationCity || s.deliveryAddress || "Destination").toUpperCase()}</span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#e2dfd7] pt-2 text-xs">
                  <span className="text-neutral-600 font-mono text-[11px]">
                    {s.assignedAgentName || "SwiftDispatch Fleet"}
                  </span>
                  {getStatusBadge(s.status)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

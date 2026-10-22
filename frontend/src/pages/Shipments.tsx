import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight,
  Package,
  PlusCircle,
  Search,
  Truck,
} from "lucide-react"
import { shipmentApi } from "../lib/shipmentApi"
import type { ShipmentResponse, ShipmentStatus } from "../types/api"

export default function Shipments() {
  const [shipments, setShipments] = useState<ShipmentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("All")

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
          : "Unable to load shipments from backend.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShipments()
  }, [])

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      const q = search.toLowerCase().trim()
      const matchesSearch =
        !q ||
        shipment.trackingNumber.toLowerCase().includes(q) ||
        (shipment.senderAddress &&
          shipment.senderAddress.toLowerCase().includes(q)) ||
        (shipment.recipientAddress &&
          shipment.recipientAddress.toLowerCase().includes(q)) ||
        (shipment.senderName &&
          shipment.senderName.toLowerCase().includes(q)) ||
        (shipment.recipientName &&
          shipment.recipientName.toLowerCase().includes(q))

      const matchesFilter =
        filter === "All" || shipment.status === filter

      return matchesSearch && matchesFilter
    })
  }, [shipments, search, filter])

  const activeCount = shipments.filter(
    (shipment) =>
      shipment.status === "In Transit" ||
      shipment.status === "Out for Delivery",
  ).length

  const deliveredCount = shipments.filter(
    (shipment) => shipment.status === "Delivered",
  ).length

  const statusClass = (status: ShipmentStatus) => {
    switch (status) {
      case "Delivered":
        return "bg-emerald-400/10 text-emerald-300 border-emerald-400/20"
      case "Out for Delivery":
        return "bg-blue-400/10 text-blue-300 border-blue-400/20"
      case "In Transit":
        return "bg-violet-400/10 text-violet-300 border-violet-400/20"
      case "Cancelled":
        return "bg-red-400/10 text-red-300 border-red-400/20"
      default:
        return "bg-amber-400/10 text-amber-300 border-amber-400/20"
    }
  }

  const formatTimestamp = (val?: string) => {
    if (!val) return "Recently"
    try {
      const d = new Date(val)
      if (isNaN(d.getTime())) {
        // Human-readable string or relative time description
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-400">Shipment management</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">Shipments</h1>
          <p className="mt-2 text-sm text-slate-400">
            View, search, and track all your authenticated parcels.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 self-start sm:self-auto"
        >
          <PlusCircle size={16} />
          Book Shipment
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Total shipments</span>
            <Package className="h-5 w-5 text-blue-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {loading ? "—" : shipments.length}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Active</span>
            <Truck className="h-5 w-5 text-violet-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {loading ? "—" : activeCount}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Delivered</span>
            <Package className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {loading ? "—" : deliveredCount}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tracking number, sender, or destination..."
            className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-2.5 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500/50"
          />
        </div>

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="rounded-xl border border-white/10 bg-slate-950/60 px-4 py-2.5 text-sm text-slate-300 outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Processing">Processing</option>
          <option value="In Transit">In Transit</option>
          <option value="Out for Delivery">Out for Delivery</option>
          <option value="Delivered">Delivered</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {loading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
          <p className="mt-4 text-sm text-slate-400">Loading shipments from backend...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-8 text-center">
          <p className="font-medium text-red-300">{error}</p>
          <button
            onClick={loadShipments}
            className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && filteredShipments.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-600" />
          <h3 className="mt-4 font-medium text-white">No shipments found</h3>
          <p className="mt-2 text-sm text-slate-500">
            {search || filter !== "All"
              ? "Try adjusting your search criteria or filter."
              : "You haven't booked any shipments yet."}
          </p>
          <Link
            to="/book"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            Book your first shipment
          </Link>
        </div>
      )}

      {!loading && !error && filteredShipments.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
          <div className="divide-y divide-white/5">
            {filteredShipments.map((shipment) => (
              <div
                key={shipment.id}
                className="flex flex-col gap-4 p-5 transition hover:bg-white/[0.025] md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-medium text-white">
                      {shipment.trackingNumber}
                    </span>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs ${statusClass(
                        shipment.status,
                      )}`}
                    >
                      {shipment.status}
                    </span>

                    {shipment.speed && (
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                        {shipment.speed}
                      </span>
                    )}

                    {shipment.assignedCourierName && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-0.5 text-xs text-blue-300">
                        <Truck className="h-3 w-3" />
                        {shipment.assignedCourierName}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm text-slate-400">
                    <span className="text-slate-300">{shipment.senderAddress}</span>
                    <span className="mx-2 text-slate-600">→</span>
                    <span className="text-slate-300">{shipment.recipientAddress}</span>
                  </p>

                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span>Booked {formatTimestamp(shipment.createdAt)}</span>
                    {shipment.pickupDate && (
                      <>
                        <span>•</span>
                        <span>Pickup: {shipment.pickupDate}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-6 md:justify-end">
                  {shipment.finalPrice && (
                    <div className="text-left md:text-right">
                      <p className="text-xs text-slate-500">Fare</p>
                      <p className="mt-1 text-sm font-semibold text-emerald-400">
                        ₹{shipment.finalPrice}
                      </p>
                      {shipment.routeDistanceKm && (
                        <p className="text-[11px] text-slate-500">{shipment.routeDistanceKm} km</p>
                      )}
                    </div>
                  )}

                  <div className="text-left md:text-right">
                    <p className="text-xs text-slate-500">ETA</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {shipment.eta ? formatTimestamp(shipment.eta) : "Pending"}
                    </p>
                  </div>

                  <Link
                    to={`/track?shipment=${shipment.trackingNumber}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
                  >
                    Track
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight,
  CheckSquare,
  Download,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Square,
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
  const [selectedIds, setSelectedIds] = useState<number[]>([])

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
        ((shipment.pickupAddress || shipment.senderAddress) &&
          (shipment.pickupAddress || shipment.senderAddress)!.toLowerCase().includes(q)) ||
        ((shipment.deliveryAddress || shipment.recipientAddress) &&
          (shipment.deliveryAddress || shipment.recipientAddress)!.toLowerCase().includes(q)) ||
        (shipment.senderName &&
          shipment.senderName.toLowerCase().includes(q)) ||
        (shipment.receiverName &&
          shipment.receiverName.toLowerCase().includes(q))

      const normStatus = (s?: string) => (s || "").toUpperCase().replace(/[\s-]+/g, "_")
      const sNorm = normStatus(shipment.status)
      let matchesFilter = true
      if (filter === "All") {
        matchesFilter = true
      } else if (filter === "In transit") {
        matchesFilter = sNorm === "IN_TRANSIT"
      } else if (filter === "Out for delivery") {
        matchesFilter = sNorm === "OUT_FOR_DELIVERY"
      } else if (filter === "Processing" || filter === "Booked") {
        matchesFilter = sNorm === "BOOKED" || sNorm === "PROCESSING"
      } else if (filter === "Delivered") {
        matchesFilter = sNorm === "DELIVERED"
      } else if (filter === "Exceptions") {
        matchesFilter = sNorm === "CANCELLED"
      } else {
        matchesFilter = sNorm === normStatus(filter)
      }

      return matchesSearch && matchesFilter
    })
  }, [shipments, search, filter])

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredShipments.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(filteredShipments.map((s) => s.id))
    }
  }

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const formatTimestamp = (val?: string) => {
    if (!val) return "Pending"
    try {
      const d = new Date(val)
      if (isNaN(d.getTime())) {
        return val
      }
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

  const getStatusBadge = (status: ShipmentStatus | string) => {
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
            Cancelled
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
    const listToExport =
      selectedIds.length > 0
        ? shipments.filter((s) => selectedIds.includes(s.id))
        : shipments

    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["TrackingID,Sender,Recipient,Status,RouteDistanceKm,Speed,Fare"]
        .concat(
          listToExport.map(
            (s) =>
              `"${s.trackingNumber}","${s.senderAddress}","${s.recipientAddress}","${s.status}","${s.routeDistanceKm || ""}","${s.speed || ""}","${s.finalPrice || ""}"`,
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

  const printLabels = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" />
            ■ T-02 / ALL SHIPMENTS
          </div>

          <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
            Shipments
          </h1>

          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Manage every consignment across modes and active dispatch lanes.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c] self-start lg:self-auto"
        >
          <Plus className="h-3.5 w-3.5 stroke-[3]" />
          Book shipment
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-md border border-[#e2dfd7] bg-white p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tracking number, sender, or destination..."
            className="w-full rounded-md border border-[#e2dfd7] bg-[#f9f8f6] py-2 pl-9 pr-4 text-xs text-[#16191d] outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "All", label: "All" },
            { id: "In transit", label: "In transit" },
            { id: "Out for delivery", label: "Out for delivery" },
            { id: "Processing", label: "Processing" },
            { id: "Delivered", label: "Delivered" },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setFilter(pill.id)}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition ${
                filter === pill.id
                  ? "bg-[#16191d] text-white"
                  : "bg-[#f4f3ef] text-neutral-600 hover:bg-[#e9e7e0] hover:text-neutral-900"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Bulk Action Controls */}
        <div className="flex items-center gap-2 border-t border-[#e2dfd7] pt-2 lg:border-t-0 lg:pt-0">
          <button
            onClick={exportManifest}
            className="inline-flex items-center gap-1 rounded-md border border-[#e2dfd7] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-neutral-700 hover:bg-[#f9f8f6] transition"
            title="Export Manifest"
          >
            <Download className="h-3 w-3 text-neutral-500" />
            Export manifest
          </button>

          <button
            onClick={printLabels}
            className="inline-flex items-center gap-1 rounded-md border border-[#e2dfd7] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-neutral-700 hover:bg-[#f9f8f6] transition"
            title="Print Labels"
          >
            <Printer className="h-3 w-3 text-neutral-500" />
            Print labels
          </button>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">
            Fetching registered consignments...
          </p>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="rounded-md border border-[#fed7aa] bg-[#fff7ed] p-6 text-center text-[#9a3412]">
          <p className="font-semibold text-sm">{error}</p>
          <button
            onClick={loadShipments}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-3.5 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && filteredShipments.length === 0 && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <Package className="mx-auto h-10 w-10 text-neutral-400" />
          <h3 className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
            No Shipments Found
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            {search || filter !== "All"
              ? "No consignments match your search filter criteria."
              : "No active or historical shipments registered yet."}
          </p>
          <Link
            to="/book"
            className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3]" />
            Book a shipment
          </Link>
        </div>
      )}

      {/* Shipments Table */}
      {!loading && !error && filteredShipments.length > 0 && (
        <div className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2dfd7] bg-[#f9f8f6] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <button
                      onClick={toggleSelectAll}
                      className="text-neutral-500 hover:text-neutral-900"
                    >
                      {selectedIds.length === filteredShipments.length && filteredShipments.length > 0 ? (
                        <CheckSquare className="h-4 w-4 text-[#ea580c]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </th>
                  <th className="px-4 py-3">ID / Reference</th>
                  <th className="px-4 py-3">Customer / Recipient</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Mode / Distance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">ETA</th>
                  <th className="px-4 py-3">Fare</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2dfd7]">
                {filteredShipments.map((s) => {
                  const isSelected = selectedIds.includes(s.id)
                  return (
                    <tr
                      key={s.id}
                      className={`hover:bg-[#fcfbf9] transition ${
                        isSelected ? "bg-[#fff7ed]/40" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <button
                          onClick={() => toggleSelect(s.id)}
                          className="text-neutral-400 hover:text-neutral-800"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-[#ea580c]" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-[#16191d]">
                          {s.trackingNumber}
                        </div>
                        {s.speed && (
                          <span className="font-mono text-[10px] uppercase text-neutral-400">
                            {s.speed}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-medium text-neutral-900">
                          {s.recipientName || s.senderName || "Standard Recipient"}
                        </p>
                        {s.assignedCourierName && (
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-neutral-500">
                            <Truck className="h-3 w-3 text-[#ea580c]" />
                            {s.assignedCourierName}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[11px] text-neutral-600">
                        <span className="font-semibold text-neutral-900">
                          {s.senderAddress || "Origin"}
                        </span>
                        <span className="mx-2 text-neutral-400">──◆──</span>
                        <span className="font-semibold text-neutral-900">
                          {s.recipientAddress || "Destination"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-neutral-600">
                        <span className="font-semibold text-neutral-900">
                          {s.routeDistanceKm ? `${s.routeDistanceKm} km` : "Road"}
                        </span>
                        {s.weight && (
                          <span className="block text-[10px] text-neutral-400">
                            {s.weight} kg
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {getStatusBadge(s.status)}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-neutral-600">
                        {s.eta ? formatTimestamp(s.eta) : "Schedule Pending"}
                      </td>

                      <td className="px-4 py-3.5 font-mono font-semibold text-neutral-900">
                        ₹{s.finalPrice || "—"}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <Link
                          to={`/track?shipment=${s.trackingNumber}`}
                          className="inline-flex items-center gap-1 rounded border border-[#e2dfd7] bg-white px-2.5 py-1 font-mono text-xs font-semibold text-neutral-700 hover:border-[#ea580c] hover:text-[#ea580c] transition"
                        >
                          Track
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

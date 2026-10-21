import { useEffect, useState } from "react"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Navigation,
  Package,
  Radio,
  ShieldAlert,
  Truck,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react"

import {
  couriers,
  fleetStats,
  operationalAlerts,
} from "../data/operations"
import { useAuth } from "../context/AuthContext"
import { shipmentApi } from "../lib/shipmentApi"
import type { ShipmentResponse } from "../types/api"

const statusStyles = {
  "On route": "bg-blue-500/10 text-blue-400 ring-blue-500/20",
  Available: "bg-emerald-500/10 text-emerald-400 ring-emerald-500/20",
  Break: "bg-amber-500/10 text-amber-400 ring-amber-500/20",
}

export default function Admin() {
  const { user } = useAuth()
  const [adminShipments, setAdminShipments] = useState<ShipmentResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [assigningId, setAssigningId] = useState<number | null>(null)
  const [selectedCourierMap, setSelectedCourierMap] = useState<Record<number, string>>({})
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [assignmentFilter, setAssignmentFilter] = useState<"ALL" | "ACTIVE" | "UNASSIGNED" | "ASSIGNED">("ALL")

  const isAdmin = user?.role === "ADMIN"

  const registeredCouriers = couriers.map((c) => ({
    id: parseInt(c.id.replace(/\D/g, ""), 10) || 1000,
    name: c.name,
    vehicle: c.vehicle,
  }))

  const loadShipments = () => {
    if (isAdmin) {
      setLoading(true)
      shipmentApi
        .getAll()
        .then((data) => setAdminShipments(data))
        .catch((err) => {
          setActionMessage({
            type: "error",
            text: err instanceof Error ? err.message : "Failed to load shipments.",
          })
        })
        .finally(() => setLoading(false))
    }
  }

  useEffect(() => {
    loadShipments()
  }, [isAdmin])

  const handleAssign = async (shipmentId: number, courierId: number | null, courierName?: string | null) => {
    try {
      setAssigningId(shipmentId)
      setActionMessage(null)
      const updated = await shipmentApi.assignCourier(shipmentId, courierId, courierName)
      setAdminShipments((prev) =>
        prev.map((s) => (s.id === shipmentId ? updated : s))
      )
      setActionMessage({
        type: "success",
        text: courierId
          ? `Shipment ${updated.trackingNumber} successfully assigned to ${courierName || `Courier #${courierId}`}.`
          : `Shipment ${updated.trackingNumber} courier assignment removed.`,
      })
    } catch (err: unknown) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update courier assignment.",
      })
    } finally {
      setAssigningId(null)
    }
  }

  const filteredAssignmentShipments = adminShipments.filter((s) => {
    const isTerminal = s.status === "Delivered" || s.status === "Cancelled"
    if (assignmentFilter === "UNASSIGNED") return !s.assignedCourierId && !isTerminal
    if (assignmentFilter === "ASSIGNED") return !!s.assignedCourierId
    if (assignmentFilter === "ACTIVE") return !isTerminal
    return true
  })

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-md rounded-2xl border border-amber-500/20 bg-amber-500/5 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <ShieldAlert size={24} />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-white">Administrator Access Required</h2>
          <p className="mt-2 text-sm text-slate-400">
            The Fleet Operations Console is restricted to users with the <span className="font-semibold text-amber-300">ADMIN</span> role.
          </p>
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
            Currently authenticated: <span className="font-mono text-slate-200">{user?.email}</span> ({user?.role})
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Demo notice banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 text-xs text-slate-400">
        <Radio className="h-5 w-5 shrink-0 text-blue-400" />
        <div>
          <p className="font-semibold text-blue-300">
            Live Administrative Overview & Fleet Telemetry Status
          </p>
          <p className="mt-0.5 leading-5 text-slate-400">
            System shipments are loaded live from the <span className="text-slate-300 font-mono">shipment-service</span> via the API Gateway. Dedicated fleet vehicle tracking & courier assignment microservices are currently in design; courier records below are simulated for demonstration.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-blue-400">
            <Radio size={15} />
            Operations center
          </div>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Fleet overview
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor couriers, deliveries, and live logistics activity.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs font-medium text-emerald-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Systems operational
        </div>
      </div>

      {/* Live Admin Shipment Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
              <Package size={18} />
            </div>
            <span className="text-xs font-medium text-blue-400">Live</span>
          </div>
          <p className="mt-5 text-sm text-slate-500">Total System Shipments</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-white">
            {loading ? "..." : adminShipments.length}
          </p>
        </div>

        {fleetStats.slice(1).map((stat, index) => {
          const icons = [Truck, Navigation, Activity]
          const Icon = icons[index]

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                  <Icon size={18} />
                </div>
                <span className="text-xs font-medium text-emerald-400">
                  {stat.change}
                </span>
              </div>
              <p className="mt-5 text-sm text-slate-500">{stat.label}</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight text-white">
                {stat.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Action Notification Banner */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
            actionMessage.type === "success"
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/20 bg-red-500/10 text-red-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {actionMessage.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-slate-400 hover:text-white"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Courier Assignment & Dispatch Console */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40">
        <div className="flex flex-col gap-4 border-b border-slate-800 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-400" />
              <h2 className="text-lg font-semibold text-white">Shipment Courier Assignment</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Assign authorized couriers to active shipments. Courier telemetry updates are restricted strictly to assigned shipments.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
            {(["ALL", "ACTIVE", "UNASSIGNED", "ASSIGNED"] as const).map((filterKey) => (
              <button
                key={filterKey}
                onClick={() => setAssignmentFilter(filterKey)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  assignmentFilter === filterKey
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {filterKey === "ALL" && `All (${adminShipments.length})`}
                {filterKey === "ACTIVE" &&
                  `Active (${adminShipments.filter((s) => s.status !== "Delivered" && s.status !== "Cancelled").length})`}
                {filterKey === "UNASSIGNED" &&
                  `Unassigned (${adminShipments.filter((s) => !s.assignedCourierId && s.status !== "Delivered" && s.status !== "Cancelled").length})`}
                {filterKey === "ASSIGNED" &&
                  `Assigned (${adminShipments.filter((s) => !!s.assignedCourierId).length})`}
              </button>
            ))}
          </div>
        </div>

        {/* Table / List */}
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">
            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
            <p className="mt-3">Loading system shipments...</p>
          </div>
        ) : filteredAssignmentShipments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No shipments match the current filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3 sm:px-6">Tracking / Route</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Current Assignment</th>
                  <th className="px-5 py-3 text-right sm:px-6">Dispatch Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredAssignmentShipments.map((shipment) => {
                  const isTerminal = shipment.status === "Delivered" || shipment.status === "Cancelled"
                  const isAssigning = assigningId === shipment.id
                  const selectedVal = selectedCourierMap[shipment.id] || ""

                  return (
                    <tr key={shipment.id} className="hover:bg-slate-800/30">
                      <td className="px-5 py-4 sm:px-6">
                        <div className="font-mono font-medium text-white">
                          {shipment.trackingNumber}
                          {shipment.speed && (
                            <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                              {shipment.speed}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {shipment.senderAddress} → {shipment.recipientAddress}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            shipment.status === "Delivered"
                              ? "bg-emerald-500/10 text-emerald-400"
                              : shipment.status === "Cancelled"
                              ? "bg-red-500/10 text-red-400"
                              : shipment.status === "Out for Delivery"
                              ? "bg-blue-500/10 text-blue-400"
                              : shipment.status === "In Transit"
                              ? "bg-purple-500/10 text-purple-400"
                              : "bg-amber-500/10 text-amber-400"
                          }`}
                        >
                          {shipment.status}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        {shipment.assignedCourierId ? (
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-blue-300">
                              <Truck className="h-3.5 w-3.5" />
                              <span>{shipment.assignedCourierName || `Courier #${shipment.assignedCourierId}`}</span>
                            </div>
                            <span className="text-[11px] text-slate-500">
                              ID: {shipment.assignedCourierId}
                            </span>
                          </div>
                        ) : (
                          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-400">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right sm:px-6">
                        {isTerminal ? (
                          <span className="text-xs text-slate-500 italic">
                            Terminal state (Locked)
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={selectedVal}
                              disabled={isAssigning}
                              onChange={(e) =>
                                setSelectedCourierMap((prev) => ({
                                  ...prev,
                                  [shipment.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 outline-none focus:border-blue-500"
                            >
                              <option value="">Select courier...</option>
                              {registeredCouriers.map((c) => (
                                <option key={c.id} value={`${c.id}:${c.name}`}>
                                  {c.name} (#{c.id})
                                </option>
                              ))}
                            </select>

                            <button
                              disabled={isAssigning || !selectedVal}
                              onClick={() => {
                                const [cIdStr, cName] = selectedVal.split(":")
                                handleAssign(shipment.id, parseInt(cIdStr, 10), cName)
                              }}
                              className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-blue-500 disabled:opacity-40"
                            >
                              {isAssigning ? "Saving..." : "Assign"}
                            </button>

                            {shipment.assignedCourierId && (
                              <button
                                disabled={isAssigning}
                                onClick={() => handleAssign(shipment.id, null, null)}
                                title="Unassign courier"
                                className="rounded-lg border border-red-500/20 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20 disabled:opacity-40"
                              >
                                <UserX className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live fleet */}
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5 sm:px-6">
            <div>
              <h2 className="font-semibold text-white">Active Couriers</h2>
              <p className="mt-1 text-sm text-slate-500">
                Simulated courier activity
              </p>
            </div>

            <span className="flex items-center gap-2 text-xs text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {couriers.length} registered
            </span>
          </div>

          <div className="divide-y divide-slate-800">
            {couriers.map((courier) => (
              <div
                key={courier.id}
                className="px-5 py-5 transition hover:bg-slate-900 sm:px-6"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-slate-400">
                    <Truck size={18} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-200">
                          {courier.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {courier.vehicle} · {courier.location}
                        </p>
                      </div>

                      <span
                        className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
                          statusStyles[courier.status as keyof typeof statusStyles] ||
                          "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {courier.status}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span>{courier.deliveries} deliveries</span>
                      <span>·</span>
                      <span>{courier.completion}% completion</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Operational Alerts */}
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="border-b border-slate-800 px-5 py-5 sm:px-6">
            <h2 className="font-semibold text-white">System Alerts</h2>
            <p className="mt-1 text-sm text-slate-500">Live operational events</p>
          </div>

          <div className="divide-y divide-slate-800">
            {operationalAlerts.map((alert) => (
              <div key={alert.id} className="p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <p className="text-sm font-medium text-slate-200">{alert.message}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <Clock3 className="h-3 w-3" />
                      <span>{alert.time}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

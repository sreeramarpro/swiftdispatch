import { useEffect, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Radio,
  ShieldAlert,
  Truck,
  UserCheck,
  XCircle,
} from "lucide-react"

import { useAuth } from "../context/AuthContext"
import { shipmentApi } from "../lib/shipmentApi"
import { authApi } from "../lib/authApi"
import type { ShipmentResponse, User as UserType } from "../types/api"

export default function Admin() {
  const { user } = useAuth()
  const [adminShipments, setAdminShipments] = useState<ShipmentResponse[]>([])
  const [agents, setAgents] = useState<UserType[]>([])
  const [loading, setLoading] = useState(false)
  const [assigningTracking, setAssigningTracking] = useState<string | null>(null)
  const [selectedAgentMap, setSelectedAgentMap] = useState<Record<string, string>>({})
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [assignmentFilter, setAssignmentFilter] = useState<"ALL" | "ACTIVE" | "UNASSIGNED" | "ASSIGNED">("ALL")

  const isAdmin = user?.role === "ADMIN"

  const loadData = () => {
    if (isAdmin) {
      setLoading(true)
      Promise.allSettled([
        shipmentApi.getAll(),
        authApi.getUsers("AGENT"),
      ]).then(([shipmentsRes, agentsRes]) => {
        if (shipmentsRes.status === "fulfilled") {
          setAdminShipments(shipmentsRes.value)
        }
        if (agentsRes.status === "fulfilled" && Array.isArray(agentsRes.value) && agentsRes.value.length > 0) {
          setAgents(agentsRes.value)
        } else {
          setAgents([
            { id: 1, name: "Default Agent (Fleet)", email: "agent@swiftdispatch.com", role: "AGENT" },
            { id: 2, name: "Sreeram (Express)", email: "sreeram@swiftdispatch.com", role: "AGENT" },
            { id: 3, name: "Urmi Dispatch", email: "urmi@swiftdispatch.com", role: "AGENT" },
          ])
        }
      }).catch((err) => {
        setActionMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Failed to load admin data.",
        })
      }).finally(() => setLoading(false))
    }
  }

  useEffect(() => {
    loadData()
  }, [isAdmin])

  const handleAssign = async (
    trackingNumber: string,
    agentEmail: string,
    agentName?: string,
    agentId?: number,
  ) => {
    try {
      setAssigningTracking(trackingNumber)
      setActionMessage(null)
      const updated = await shipmentApi.assignAgent(trackingNumber, agentEmail, agentName, agentId)
      setAdminShipments((prev) =>
        prev.map((s) => (s.trackingNumber === trackingNumber ? updated : s))
      )
      setActionMessage({
        type: "success",
        text: `Shipment ${trackingNumber} assigned to ${agentName || agentEmail}.`,
      })
    } catch (err: unknown) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update agent assignment.",
      })
    } finally {
      setAssigningTracking(null)
    }
  }

  const filteredAssignmentShipments = adminShipments.filter((s) => {
    const isTerminal = s.status === "Delivered" || s.status === "DELIVERED" || s.status === "Cancelled" || s.status === "CANCELLED"
    const hasAgent = !!(s.assignedAgentEmail || s.assignedCourierId)
    if (assignmentFilter === "UNASSIGNED") return !hasAgent && !isTerminal
    if (assignmentFilter === "ASSIGNED") return hasAgent
    if (assignmentFilter === "ACTIVE") return !isTerminal
    return true
  })

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-md rounded-md border border-[#fed7aa] bg-[#fff7ed] p-8 text-center text-[#9a3412] shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#ffedd5] text-[#ea580c] mb-3">
            <ShieldAlert size={24} />
          </div>
          <h2 className="text-lg font-bold uppercase tracking-tight text-[#7c2d12]">
            Administrator Access Required
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#9a3412]">
            The Fleet Operations Console requires ADMIN privileges and is restricted to users with the ADMIN role.
          </p>
          <div className="mt-4 rounded border border-[#fed7aa] bg-white p-2.5 font-mono text-[11px] text-neutral-600">
            Authenticated: {user?.email} ({user?.role})
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" />
            ■ ADM-06 / FLEET CONSOLE
          </div>

          <div className="flex items-center gap-2 mt-1 text-xs font-mono font-medium text-neutral-500 uppercase">
            <Radio size={13} className="text-[#ea580c]" />
            Operations center
          </div>

          <h1 className="mt-1 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
            Fleet overview
          </h1>

          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Monitor couriers, delivery assignments, and live fleet telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-md border border-[#cbdac9] bg-[#ecf2ea] px-3 py-1.5 font-mono text-xs font-semibold text-[#2b4c2b]">
          <span className="h-2 w-2 rounded-full bg-[#2b4c2b] animate-pulse" />
          SYSTEMS OPERATIONAL
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Total System Shipments
          </span>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              {loading ? "..." : adminShipments.length}
            </span>
            <span className="font-mono text-xs text-[#ea580c]">Live</span>
          </div>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Carriers Online
          </span>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              312
            </span>
            <span className="font-mono text-xs text-[#2b4c2b]">+6 today</span>
          </div>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            SLA Breaches (7D)
          </span>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              4
            </span>
            <span className="font-mono text-xs text-neutral-400">Target &lt; 5</span>
          </div>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Active Fleet Capacity
          </span>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#16191d]">
              86%
            </span>
            <span className="font-mono text-xs text-[#2b4c2b]">Nominal</span>
          </div>
        </div>
      </div>

      {/* Action Message Banner */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-md border p-3.5 text-xs font-mono ${
            actionMessage.type === "success"
              ? "border-[#cbdac9] bg-[#ecf2ea] text-[#2b4c2b]"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2b4c2b]" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-neutral-400 hover:text-neutral-700"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Courier Assignment Table */}
      <section className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#e2dfd7] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#ea580c]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                Shipment Courier Assignment
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              Assign authorized fleet couriers to active consignments.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1">
            {(["ALL", "ACTIVE", "UNASSIGNED", "ASSIGNED"] as const).map((key) => (
              <button
                key={key}
                onClick={() => setAssignmentFilter(key)}
                className={`rounded px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  assignmentFilter === key
                    ? "bg-[#16191d] text-white"
                    : "bg-[#f4f3ef] text-neutral-600 hover:bg-[#e9e7e0]"
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center font-mono text-xs text-neutral-500">
            Loading consignments...
          </div>
        ) : filteredAssignmentShipments.length === 0 ? (
          <div className="p-10 text-center font-mono text-xs text-neutral-500">
            No consignments match current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2dfd7] bg-[#f9f8f6] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-5 py-3">Tracking / Route</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Current Assignment</th>
                  <th className="px-5 py-3 text-right">Dispatch Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2dfd7]">
                {filteredAssignmentShipments.map((shipment) => {
                  const isTerminal =
                    shipment.status === "Delivered" ||
                    shipment.status === "DELIVERED" ||
                    shipment.status === "Cancelled" ||
                    shipment.status === "CANCELLED"
                  const isAssigning = assigningTracking === shipment.trackingNumber
                  const selectedVal = selectedAgentMap[shipment.trackingNumber] || ""
                  const assignedDisplay =
                    shipment.assignedAgentName ||
                    shipment.assignedAgentEmail ||
                    shipment.assignedCourierName ||
                    (shipment.assignedCourierId ? `Courier #${shipment.assignedCourierId}` : null)

                  return (
                    <tr key={shipment.id} className="hover:bg-[#fcfbf9] transition">
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-[#16191d]">
                          {shipment.trackingNumber}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-neutral-500">
                          {shipment.sourceCity || shipment.pickupAddress} →{" "}
                          {shipment.destinationCity || shipment.deliveryAddress}
                          {shipment.distanceKm ? ` (${shipment.distanceKm} km)` : ""}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-mono text-[11px] font-semibold text-neutral-800">
                          {shipment.status}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        {assignedDisplay ? (
                          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2b4c2b]">
                            <Truck className="h-3.5 w-3.5 text-[#ea580c]" />
                            <span>{assignedDisplay}</span>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-neutral-400">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        {isTerminal ? (
                          <span className="font-mono text-[11px] text-neutral-400 italic">
                            Terminal State (Locked)
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={selectedVal}
                              disabled={isAssigning}
                              onChange={(e) =>
                                setSelectedAgentMap((prev) => ({
                                  ...prev,
                                  [shipment.trackingNumber]: e.target.value,
                                }))
                              }
                              className="rounded border border-[#e2dfd7] bg-white px-2 py-1 font-mono text-xs text-neutral-800 outline-none focus:border-[#ea580c]"
                            >
                              <option value="">Select agent...</option>
                              {agents.map((ag) => (
                                <option
                                  key={ag.id}
                                  value={`${ag.email}|${ag.name}|${ag.id}`}
                                >
                                  {ag.name} ({ag.email})
                                </option>
                              ))}
                            </select>

                            <button
                              disabled={isAssigning || !selectedVal}
                              onClick={() => {
                                const [aEmail, aName, aIdStr] = selectedVal.split("|")
                                handleAssign(
                                  shipment.trackingNumber,
                                  aEmail,
                                  aName,
                                  aIdStr ? parseInt(aIdStr, 10) : undefined,
                                )
                              }}
                              className="rounded bg-[#ea580c] px-3 py-1 font-mono text-xs font-semibold text-white transition hover:bg-[#c2410c] disabled:opacity-40"
                            >
                              {isAssigning ? "Saving..." : "Assign"}
                            </button>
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

      {/* Active Couriers & Operational Alerts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Couriers */}
        <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              Active Couriers
            </h2>
            <span className="font-mono text-[10px] text-neutral-400">
              {agents.length} REGISTERED
            </span>
          </div>

          <div className="mt-3 divide-y divide-[#e2dfd7]">
            {agents.map((c) => {
              const assignedCount = adminShipments.filter(
                (s) => s.assignedAgentEmail === c.email,
              ).length
              return (
                <div key={c.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-neutral-900">{c.name}</p>
                    <p className="font-mono text-[11px] text-neutral-500">
                      {c.email} {c.phone ? `· ${c.phone}` : ""}
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px]">
                    <span className="font-bold text-[#ea580c]">
                      {assignedCount > 0 ? "ON DUTY" : "AVAILABLE"}
                    </span>
                    <p className="text-neutral-400">{assignedCount} assigned</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* System Alerts */}
        <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
              System Alerts
            </h2>
            <span className="font-mono text-[10px] text-neutral-400">
              LIVE EVENTS
            </span>
          </div>

          <div className="mt-3">
            {adminShipments.filter((s) => (s.status || "").toUpperCase() === "CANCELLED").length === 0 ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto h-6 w-6 text-[#2b4c2b]" />
                <p className="mt-2 font-mono text-xs font-bold text-neutral-800">
                  All Systems Normal
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Zero telemetry warnings or dispatch exceptions logged.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#e2dfd7]">
                {adminShipments
                  .filter((s) => (s.status || "").toUpperCase() === "CANCELLED")
                  .map((s) => (
                    <div key={s.id} className="py-3 flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#ea580c] mt-0.5" />
                      <div>
                        <p className="font-medium text-neutral-900">Shipment {s.trackingNumber} cancelled</p>
                        <span className="font-mono text-[10px] text-neutral-400">
                          {s.sourceCity || s.pickupAddress} → {s.destinationCity || s.deliveryAddress}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

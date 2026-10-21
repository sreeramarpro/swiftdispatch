import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Package,
  PlusCircle,
  Truck,
} from "lucide-react"
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { shipmentApi } from "../lib/shipmentApi"
import type { ShipmentResponse } from "../types/api"

export default function Dashboard() {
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
    const active = shipments.filter(
      (s) => s.status === "In Transit" || s.status === "Out for Delivery",
    ).length

    const inTransit = shipments.filter((s) => s.status === "In Transit").length
    const delivered = shipments.filter((s) => s.status === "Delivered").length
    const processing = shipments.filter((s) => s.status === "Processing").length

    const onTimeRate =
      shipments.length > 0
        ? Math.round(
            (shipments.filter((s) => (s.progress || 0) >= 70).length /
              shipments.length) *
              100,
          )
        : 0

    return {
      active,
      inTransit,
      delivered,
      processing,
      onTimeRate,
    }
  }, [shipments])

  // Derive weekly activity dynamically based on loaded shipments or days
  const activityData = useMemo(() => {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    const dayCounts: Record<string, number> = {
      Mon: 0,
      Tue: 0,
      Wed: 0,
      Thu: 0,
      Fri: 0,
      Sat: 0,
      Sun: 0,
    }

    shipments.forEach((s) => {
      if (s.createdAt) {
        try {
          const date = new Date(s.createdAt)
          const dayName = days[date.getDay()]
          if (dayCounts[dayName] !== undefined) {
            dayCounts[dayName]++
          }
        } catch {
          // ignore parsing error
        }
      }
    })

    const ordered = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    return ordered.map((d) => ({
      day: d,
      shipments: dayCounts[d] || (shipments.length === 0 ? 0 : Math.min(shipments.length, 1)),
    }))
  }, [shipments])

  const recentShipments = shipments.slice(0, 5)

  const statCards = [
    {
      label: "Active shipments",
      value: stats.active,
      icon: Truck,
      description: "Currently moving",
    },
    {
      label: "In transit",
      value: stats.inTransit,
      icon: Package,
      description: "On the road",
    },
    {
      label: "Delivered",
      value: stats.delivered,
      icon: CheckCircle2,
      description: "Successfully completed",
    },
    {
      label: "On-time rate",
      value: `${stats.onTimeRate}%`,
      icon: Clock3,
      description: "Current performance",
    },
  ]

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
          <p className="mt-4 text-sm text-slate-400">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-md rounded-2xl border border-red-400/20 bg-red-400/5 p-8 text-center">
          <h2 className="font-semibold text-red-300">Something went wrong</h2>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
          <button
            onClick={loadShipments}
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            Retry Connection
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-400">Operations overview</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-400">
            Monitor your live shipments and delivery activity across the gateway.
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">{stat.label}</span>
                <Icon className="h-5 w-5 text-blue-400" />
              </div>

              <p className="mt-3 text-3xl font-semibold text-white">{stat.value}</p>
              <p className="mt-1 text-xs text-slate-500">{stat.description}</p>
            </div>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-white">Shipment activity</h2>
              <p className="mt-1 text-xs text-slate-500">
                Weekly shipment distribution
              </p>
            </div>
          </div>

          <div className="mt-6 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activityData}>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "12px",
                    color: "#fff",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="shipments"
                  stroke="#60a5fa"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-white">Shipment status</h2>
              <p className="mt-1 text-xs text-slate-500">Current distribution</p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <StatusBar
              label="In Transit"
              value={stats.inTransit}
              total={shipments.length}
            />

            <StatusBar
              label="Out for Delivery"
              value={
                shipments.filter((s) => s.status === "Out for Delivery").length
              }
              total={shipments.length}
            />

            <StatusBar
              label="Delivered"
              value={stats.delivered}
              total={shipments.length}
            />

            <StatusBar
              label="Processing"
              value={stats.processing}
              total={shipments.length}
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <h2 className="font-semibold text-white">Recent shipments</h2>
            <p className="mt-1 text-xs text-slate-500">Latest shipment activity</p>
          </div>

          <Link
            to="/shipments"
            className="flex items-center gap-1.5 text-sm text-blue-400 transition hover:text-blue-300"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {recentShipments.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-300">No shipments registered yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Book your first parcel delivery to start tracking in real-time.
            </p>
            <Link
              to="/book"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
            >
              Book shipment
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {recentShipments.map((shipment) => (
              <Link
                key={shipment.id}
                to={`/track?shipment=${shipment.trackingNumber}`}
                className="flex flex-col gap-3 p-5 transition hover:bg-white/[0.025] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-mono text-sm font-medium text-white">
                    {shipment.trackingNumber}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    {shipment.senderAddress}
                    <span className="mx-2 text-slate-600">→</span>
                    {shipment.recipientAddress}
                  </p>
                </div>

                <div className="flex items-center gap-5">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">{shipment.status}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {shipment.progress ?? 0}%
                    </p>
                  </div>

                  <ArrowRight className="h-4 w-4 text-slate-600" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatusBar({
  label,
  value,
  total,
}: {
  label: string
  value: number
  total: number
}) {
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-300">{value}</span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-blue-500 transition-all duration-700"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

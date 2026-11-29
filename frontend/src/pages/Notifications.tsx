import { useEffect, useMemo, useState } from "react"
import { Bell, Check, CheckCheck } from "lucide-react"
import { Link } from "react-router-dom"
import { notificationApi } from "../lib/notificationApi"
import { useAuth } from "../context/AuthContext"
import type { NotificationResponse } from "../types/api"

export default function Notifications() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<NotificationResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<"all" | "unread">("all")

  async function loadNotifications() {
    try {
      setLoading(true)
      setError("")
      let data: NotificationResponse[]
      if (user?.id) {
        data = await notificationApi.getByUser(user.id)
      } else {
        data = await notificationApi.getAll()
      }
      setNotifications(Array.isArray(data) ? data : [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load notifications from backend.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadNotifications() }, [user?.id])

  // Normalize read status (backend uses readStatus boolean)
  const isRead = (n: NotificationResponse) => n.read === true || n.readStatus === true

  const unreadCount = notifications.filter((n) => !isRead(n)).length

  const filteredNotifications = useMemo(() => {
    if (filter === "unread") return notifications.filter((n) => !isRead(n))
    return notifications
  }, [notifications, filter])

  function getCategory(type?: string) {
    switch (type?.toLowerCase()) {
      case "delivery": return "DELIVERY"
      case "tracking": return "IN TRANSIT"
      case "alert": case "warning": return "EXCEPTION"
      default: return "SYSTEM"
    }
  }

  function formatTime(iso?: string) {
    if (!iso) return "Today"
    try {
      return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    } catch { return iso }
  }

  function extractTracking(text?: string): string | null {
    if (!text) return null
    const match = text.match(/SD[A-Z0-9]{8}/i)
    return match ? match[0].toUpperCase() : null
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" /> ■ NTF-05 / NOTIFICATIONS
          </div>
          <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">Notifications</h1>
          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">Updates & alerts across all active dispatch lanes.</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={async () => { /* Mark all read is best-effort */ }} className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#e2dfd7] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-neutral-800 shadow-sm transition hover:bg-[#f9f8f6]">
            <CheckCheck className="h-3.5 w-3.5 text-[#ea580c]" /> Mark all read
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#e2dfd7]">
        {(["all", "unread"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`border-b-2 px-3 pb-2.5 font-mono text-xs font-semibold transition ${filter === f ? "border-[#ea580c] text-neutral-900" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>
            {f === "all" ? `All (${notifications.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">Syncing notifications...</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="rounded-md border border-[#fed7aa] bg-[#fff7ed] p-6 text-center text-[#9a3412]">
          <p className="font-semibold text-sm">{error}</p>
          <button onClick={loadNotifications} className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-3.5 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition">Retry</button>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && filteredNotifications.length === 0 && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <Bell className="mx-auto h-10 w-10 text-neutral-400" />
          <h2 className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
            {filter === "unread" ? "All Caught Up" : "No Notifications"}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            {filter === "unread" ? "Zero unread alerts." : "Shipment milestones and system events will appear here."}
          </p>
        </div>
      )}

      {/* List */}
      {!loading && !error && filteredNotifications.length > 0 && (
        <div className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm">
          <div className="divide-y divide-[#e2dfd7]">
            {filteredNotifications.map((n) => {
              const cat = getCategory(n.type)
              const tracking = extractTracking(n.message) || (n.trackingNumber ? n.trackingNumber : null)
              const isException = cat === "EXCEPTION"
              const read = isRead(n)
              return (
                <div key={n.id} className={`flex items-start gap-4 p-5 transition ${read ? "hover:bg-[#fcfbf9]" : "bg-[#fff7ed]/30 hover:bg-[#fff7ed]/50"}`}>
                  <div className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-xs ${isException ? "bg-[#ea580c]" : "bg-neutral-400"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${isException ? "text-[#ea580c]" : "text-neutral-500"}`}>{cat}</span>
                        {!read && <span className="h-1.5 w-1.5 rounded-full bg-[#ea580c]" />}
                      </div>
                      <span className="font-mono text-[11px] text-neutral-400">{formatTime(n.createdAt)}</span>
                    </div>
                    {n.title && <h3 className="mt-1 text-xs font-bold text-neutral-900">{n.title}</h3>}
                    <p className="mt-0.5 text-xs text-neutral-600">{n.message}</p>
                    {tracking && (
                      <Link to={`/track?shipment=${tracking}`} className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#ea580c] hover:underline">
                        Inspect {tracking} →
                      </Link>
                    )}
                  </div>
                  {!read && (
                    <button className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition" title="Mark as read">
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

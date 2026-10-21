import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  Bell,
  Check,
  CheckCheck,
  Package,
  ShieldAlert,
  Truck,
} from "lucide-react"
import { notificationApi } from "../lib/notificationApi"
import type { NotificationResponse, NotificationType } from "../types/api"

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<"all" | "unread">("all")

  async function loadNotifications() {
    try {
      setLoading(true)
      setError("")
      const data = await notificationApi.getAll()
      setNotifications(data)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications from backend.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadNotifications()
  }, [])

  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length

  const filteredNotifications = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((notification) => !notification.read)
    }
    return notifications
  }, [notifications, filter])

  async function handleMarkAsRead(id: number) {
    try {
      await notificationApi.markAsRead(id)
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, read: true }
            : notification,
        ),
      )
    } catch {
      // Best-effort update
    }
  }

  async function handleMarkAllAsRead() {
    try {
      await notificationApi.markAllAsRead()
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          read: true,
        })),
      )
    } catch {
      // Best-effort update
    }
  }

  function getIcon(type: NotificationType | string) {
    switch (type?.toLowerCase()) {
      case "delivery":
        return CheckCheck
      case "tracking":
        return Truck
      case "alert":
      case "warning":
        return ShieldAlert
      default:
        return Package
    }
  }

  function getIconStyle(type: NotificationType | string) {
    switch (type?.toLowerCase()) {
      case "delivery":
      case "success":
        return "bg-emerald-400/10 text-emerald-300"
      case "tracking":
      case "info":
        return "bg-blue-400/10 text-blue-300"
      case "alert":
      case "warning":
        return "bg-amber-400/10 text-amber-300"
      default:
        return "bg-violet-400/10 text-violet-300"
    }
  }

  function formatRelativeTime(iso?: string) {
    if (!iso) return "Recently"
    try {
      const date = new Date(iso)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      const diffHours = Math.floor(diffMins / 60)
      const diffDays = Math.floor(diffHours / 24)

      if (diffMins < 1) return "Just now"
      if (diffMins < 60) return `${diffMins} min ago`
      if (diffHours < 24) return `${diffHours} hr ago`
      if (diffDays === 1) return "Yesterday"
      return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    } catch {
      return iso
    }
  }

  function extractTrackingNumber(text: string): string | null {
    const match = text.match(/SD-[A-Z0-9]+/i)
    return match ? match[0].toUpperCase() : null
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-400">Updates & alerts</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
            Notifications
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Stay updated on your live shipments and system alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllAsRead}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 border-b border-white/10">
        <button
          onClick={() => setFilter("all")}
          className={`border-b-2 px-1 pb-3 text-sm font-medium transition ${
            filter === "all"
              ? "border-blue-400 text-white"
              : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          All
          <span className="ml-2 rounded-full bg-white/5 px-2 py-0.5 text-xs text-slate-400">
            {notifications.length}
          </span>
        </button>

        <button
          onClick={() => setFilter("unread")}
          className={`border-b-2 px-1 pb-3 text-sm font-medium transition ${
            filter === "unread"
              ? "border-blue-400 text-white"
              : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Unread
          <span className="ml-2 rounded-full bg-blue-400/10 px-2 py-0.5 text-xs text-blue-300">
            {unreadCount}
          </span>
        </button>
      </div>

      {loading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
          <p className="mt-4 text-sm text-slate-400">Loading notifications...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-red-400/70" />
          <h2 className="mt-4 font-medium text-red-300">Something went wrong</h2>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
          <button
            onClick={loadNotifications}
            className="mt-5 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && filteredNotifications.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-12 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-600" />
          <h2 className="mt-4 font-medium text-white">
            {filter === "unread" ? "You're all caught up" : "No notifications"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {filter === "unread"
              ? "There are no unread notifications right now."
              : "New shipment status changes and alerts will appear here."}
          </p>
        </div>
      )}

      {!loading && !error && filteredNotifications.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
          <div className="divide-y divide-white/5">
            {filteredNotifications.map((notification) => {
              const Icon = getIcon(notification.type)
              const iconStyle = getIconStyle(notification.type)
              const trackingNumber =
                extractTrackingNumber(notification.title) ||
                extractTrackingNumber(notification.message)

              const content = (
                <div
                  className={`flex gap-4 p-5 transition ${
                    notification.read
                      ? "hover:bg-white/[0.025]"
                      : "bg-blue-400/[0.025] hover:bg-blue-400/[0.04]"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        <h3
                          className={`text-sm font-medium ${
                            notification.read ? "text-slate-300" : "text-white"
                          }`}
                        >
                          {notification.title}
                        </h3>

                        {!notification.read && (
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                        )}
                      </div>

                      <span className="text-xs text-slate-600">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm leading-6 text-slate-400">
                      {notification.message}
                    </p>

                    {trackingNumber && (
                      <span className="mt-2 inline-block font-mono text-xs text-blue-400">
                        {trackingNumber}
                      </span>
                    )}
                  </div>

                  {!notification.read && (
                    <button
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        handleMarkAsRead(notification.id)
                      }}
                      className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white/10 hover:text-white sm:flex"
                      title="Mark as read"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )

              if (trackingNumber) {
                return (
                  <Link
                    key={notification.id}
                    to={`/track?shipment=${trackingNumber}`}
                    onClick={() => {
                      if (!notification.read) {
                        handleMarkAsRead(notification.id)
                      }
                    }}
                    className="block"
                  >
                    {content}
                  </Link>
                )
              }

              return <div key={notification.id}>{content}</div>
            })}
          </div>
        </div>
      )}
    </div>
  )
}

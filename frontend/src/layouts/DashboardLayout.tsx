import { useEffect, useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import {
  Bell,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  Settings,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react"
import { useAuth } from "../context/AuthContext"
import { notificationApi } from "../lib/notificationApi"

const navigation = [
  {
    name: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Track Shipment",
    path: "/track",
    icon: Truck,
  },
  {
    name: "Shipments",
    path: "/shipments",
    icon: Package,
  },
  {
    name: "Book Shipment",
    path: "/book",
    icon: Package,
  },
  {
    name: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
  {
    name: "Admin",
    path: "/admin",
    icon: ShieldCheck,
  },
]

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let mounted = true
    async function fetchUnreadCount() {
      try {
        const notifs = await notificationApi.getAll()
        if (mounted) {
          const unread = notifs.filter((n) => !n.read).length
          setUnreadCount(unread)
        }
      } catch {
        // Notification fetch fail shouldn't break the layout
      }
    }

    fetchUnreadCount()
    const interval = setInterval(fetchUnreadCount, 30000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [])

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  const getInitials = (name?: string, email?: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(" ")
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      }
      return name.slice(0, 2).toUpperCase()
    }
    if (email) {
      return email.slice(0, 2).toUpperCase()
    }
    return "US"
  }

  const initials = getInitials(user?.name, user?.email)
  const displayName = user?.name || user?.email || "Guest User"
  const displayRole = user?.role ? user.role.charAt(0) + user.role.slice(1).toLowerCase() : "User"

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-800 bg-[#020617] lg:block">
        <Sidebar
          initials={initials}
          displayName={displayName}
          displayRole={displayRole}
          unreadCount={unreadCount}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-800 bg-[#020617] transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-20 items-center justify-between border-b border-slate-800 px-5">
            <Brand />

            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-4">
            {navigation.map((item) => (
              <MobileNavItem
                key={item.path}
                item={item}
                unreadCount={item.path === "/notifications" ? unreadCount : undefined}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}

            <div className="my-4 border-t border-slate-800" />

            <MobileNavItem
              item={{
                name: "Settings",
                path: "/settings",
                icon: Settings,
              }}
              onNavigate={() => setMobileOpen(false)}
            />
          </nav>

          <UserCard
            initials={initials}
            displayName={displayName}
            displayRole={displayRole}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-[#020617]/95 px-4 backdrop-blur lg:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-900 hover:text-white"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Brand compact />

        <NavLink
          to="/notifications"
          className="relative rounded-lg p-2 text-slate-400 transition hover:bg-slate-900 hover:text-white"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-500" />
            </span>
          )}
        </NavLink>
      </header>

      {/* Desktop top bar */}
      <header className="fixed left-64 right-0 top-0 z-30 hidden h-16 border-b border-slate-800 bg-[#020617]/95 backdrop-blur lg:block">
        <div className="flex h-full items-center justify-between px-8">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <PanelLeftClose className="h-4 w-4" />
            Operations workspace
          </div>

          <div className="flex items-center gap-5">
            <NavLink
              to="/notifications"
              className="relative rounded-lg p-2 text-slate-400 transition hover:bg-slate-900 hover:text-white"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-500" />
                </span>
              )}
            </NavLink>

            <div className="h-6 w-px bg-slate-800" />

            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-semibold text-blue-400">
                {initials}
              </div>

              <div className="hidden xl:block">
                <p className="text-xs font-medium text-white">{displayName}</p>
                <p className="text-[11px] text-slate-500">{displayRole}</p>
              </div>

              <button
                onClick={handleLogout}
                className="ml-2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-900 hover:text-slate-300"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="min-h-screen lg:ml-64 lg:pt-16">
        <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function Sidebar({
  initials,
  displayName,
  displayRole,
  unreadCount,
  onLogout,
}: {
  initials: string
  displayName: string
  displayRole: string
  unreadCount: number
  onLogout: () => void
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-20 items-center border-b border-slate-800 px-6">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 p-4">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">
          Workspace
        </p>

        {navigation.map((item) => (
          <NavItem
            key={item.path}
            item={item}
            badge={item.path === "/notifications" && unreadCount > 0 ? unreadCount : undefined}
          />
        ))}

        <div className="my-4 border-t border-slate-800" />

        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">
          Management
        </p>

        <NavItem
          item={{
            name: "Settings",
            path: "/settings",
            icon: Settings,
          }}
        />
      </nav>

      <UserCard
        initials={initials}
        displayName={displayName}
        displayRole={displayRole}
        onLogout={onLogout}
      />
    </div>
  )
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/10">
        <Truck className="h-5 w-5 text-white" />
      </div>

      {!compact && (
        <div>
          <p className="text-sm font-semibold tracking-tight text-white">
            SwiftDispatch
          </p>
          <p className="text-[10px] text-slate-600">Logistics platform</p>
        </div>
      )}
    </div>
  )
}

function NavItem({
  item,
  badge,
}: {
  item: {
    name: string
    path: string
    icon: typeof Package
  }
  badge?: number
}) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
          isActive
            ? "bg-blue-500/10 text-blue-400"
            : "text-slate-500 hover:bg-slate-900 hover:text-slate-200"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="h-4 w-4 shrink-0" />

          <span className="flex-1">{item.name}</span>

          {badge !== undefined && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">
              {badge}
            </span>
          )}

          {isActive && <ChevronRight className="h-3.5 w-3.5 opacity-60" />}
        </>
      )}
    </NavLink>
  )
}

function MobileNavItem({
  item,
  unreadCount,
  onNavigate,
}: {
  item: {
    name: string
    path: string
    icon: typeof Package
  }
  unreadCount?: number
  onNavigate: () => void
}) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.path}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${
          isActive
            ? "bg-blue-500/10 text-blue-400"
            : "text-slate-400 hover:bg-slate-900 hover:text-white"
        }`
      }
    >
      <Icon className="h-4 w-4" />
      <span className="flex-1">{item.name}</span>
      {unreadCount !== undefined && unreadCount > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">
          {unreadCount}
        </span>
      )}
    </NavLink>
  )
}

function UserCard({
  initials,
  displayName,
  displayRole,
  onLogout,
}: {
  initials: string
  displayName: string
  displayRole: string
  onLogout: () => void
}) {
  return (
    <div className="border-t border-slate-800 p-4">
      <div className="flex items-center justify-between rounded-xl bg-slate-900/50 p-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-semibold text-blue-400">
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">{displayName}</p>
            <p className="text-[11px] text-slate-500">{displayRole}</p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="ml-2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-300"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

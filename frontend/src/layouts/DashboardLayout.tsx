import { useEffect, useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import {
  Bell,
  Box,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react"
import { useAuth } from "../context/AuthContext"
import { notificationApi } from "../lib/notificationApi"

interface NavEntry {
  idx: string
  name: string
  path: string
  icon: typeof LayoutDashboard
  roles?: string[]
}

const ALL_NAVIGATION: NavEntry[] = [
  { idx: "01", name: "Dashboard", path: "/dashboard", icon: LayoutDashboard, roles: ["ADMIN", "USER"] },
  { idx: "02", name: "My Deliveries", path: "/agent-deliveries", icon: Truck, roles: ["AGENT", "ADMIN"] },
  { idx: "03", name: "Track Shipment", path: "/track", icon: Compass },
  { idx: "04", name: "Shipments", path: "/shipments", icon: Box, roles: ["ADMIN", "USER"] },
  { idx: "05", name: "Book Shipment", path: "/book", icon: Package, roles: ["ADMIN", "USER"] },
  { idx: "06", name: "Proof of Delivery", path: "/pod", icon: ShieldCheck, roles: ["ADMIN", "AGENT"] },
  { idx: "07", name: "Admin Fleet", path: "/admin", icon: ShieldCheck, roles: ["ADMIN"] },
  { idx: "08", name: "Notifications", path: "/notifications", icon: Bell },
  { idx: "09", name: "Settings", path: "/settings", icon: Settings },
]

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [globalSearch, setGlobalSearch] = useState("")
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

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = globalSearch.trim()
    if (!q) return
    if (q.toUpperCase().startsWith("SD-")) {
      navigate(`/track?shipment=${encodeURIComponent(q.toUpperCase())}`)
    } else {
      navigate(`/shipments?search=${encodeURIComponent(q)}`)
    }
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
    return "SD"
  }

  const initials = getInitials(user?.name, user?.email)
  const displayName = user?.name || user?.email?.split("@")[0] || "Operations Lead"
  const userRole = (user?.role || "USER").toUpperCase()
  const displayRole = user?.role ? (user.role === "ADMIN" ? "OPS LEAD · RTM" : `${user.role} · ACCOUNT`) : "OPERATIONS"

  const navigation = ALL_NAVIGATION.filter(
    (item) => !item.roles || item.roles.includes(userRole),
  )

  return (
    <div className="min-h-screen bg-[#f4f3ef] text-[#16191d] font-sans antialiased">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-[#22262c] bg-[#16191d] text-white lg:block">
        <SidebarContent
          initials={initials}
          displayName={displayName}
          displayRole={displayRole}
          unreadCount={unreadCount}
          onLogout={handleLogout}
          navigation={navigation}
        />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden cursor-default"
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-[#22262c] bg-[#16191d] text-white transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-[#22262c] px-5">
            <Brand />
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-2 text-neutral-400 transition hover:bg-[#22262c] hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <p className="mb-2.5 px-3 text-[10px] font-mono font-semibold uppercase tracking-[0.2em] text-neutral-500">
              Workflow
            </p>

            <nav className="space-y-1">
              {navigation.map((item) => (
                <NavItem
                  key={item.path}
                  item={item}
                  badge={item.path === "/notifications" && unreadCount > 0 ? unreadCount : undefined}
                  onNavigate={() => setMobileOpen(false)}
                />
              ))}
            </nav>
          </div>

          <UserFooter
            initials={initials}
            displayName={displayName}
            displayRole={displayRole}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#22262c] bg-[#16191d] px-4 text-white lg:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-2 text-neutral-400 transition hover:bg-[#22262c] hover:text-white"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Brand compact />

        <NavLink
          to="/notifications"
          className="relative rounded-md p-2 text-neutral-400 transition hover:bg-[#22262c] hover:text-white"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ea580c] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ea580c]" />
            </span>
          )}
        </NavLink>
      </header>

      {/* Desktop top bar */}
      <header className="fixed left-64 right-0 top-0 z-30 hidden h-16 border-b border-[#e2dfd7] bg-white px-6 lg:block">
        <div className="flex h-full items-center justify-between gap-4">
          {/* Quick Search */}
          <form onSubmit={handleGlobalSearch} className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search ID, reference, carrier..."
                className="w-full rounded-md border border-[#e2dfd7] bg-[#f9f8f6] py-2 pl-9 pr-12 text-xs text-[#16191d] outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#e2dfd7] bg-white px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
                ⌘K
              </span>
            </div>
          </form>

          {/* Right controls */}
          <div className="flex items-center gap-4">
            {userRole === "AGENT" ? (
              <NavLink
                to="/agent-deliveries"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#16191d] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-neutral-800"
              >
                <Truck className="h-3.5 w-3.5 text-[#ea580c]" />
                My deliveries
              </NavLink>
            ) : (
              <NavLink
                to="/book"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
              >
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
                New booking
              </NavLink>
            )}

            <NavLink
              to="/notifications"
              className="relative rounded-md p-2 text-neutral-500 transition hover:bg-[#f4f3ef] hover:text-[#16191d]"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-2 w-2">
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ea580c]" />
                </span>
              )}
            </NavLink>

            <div className="h-5 w-px bg-[#e2dfd7]" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#16191d] font-mono text-xs font-bold text-white">
                {initials}
              </div>

              <div className="text-left">
                <p className="text-xs font-bold text-[#16191d] leading-none">{displayName}</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-neutral-500 leading-none">
                  {displayRole}
                </p>
              </div>

              <button
                onClick={handleLogout}
                className="ml-2 rounded-md p-1.5 text-neutral-400 transition hover:bg-[#f4f3ef] hover:text-red-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="min-h-screen lg:ml-64 lg:pt-16">
        <div className="mx-auto max-w-[1520px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function SidebarContent({
  initials,
  displayName,
  displayRole,
  unreadCount,
  onLogout,
  navigation,
}: {
  initials: string
  displayName: string
  displayRole: string
  unreadCount: number
  onLogout: () => void
  navigation: NavEntry[]
}) {
  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center border-b border-[#22262c] px-5">
        <Brand />
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto p-4">
        <p className="mb-2 px-3 text-[10px] font-mono font-semibold uppercase tracking-[0.2em] text-neutral-500">
          Workflow
        </p>

        <nav className="space-y-0.5">
          {navigation.map((item) => (
            <NavItem
              key={item.path}
              item={item}
              badge={item.path === "/notifications" && unreadCount > 0 ? unreadCount : undefined}
            />
          ))}
        </nav>
      </div>

      {/* Telemetry Indicator */}
      <div className="border-t border-[#22262c] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
            Active Telemetry
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-tight text-neutral-500">
          All shipments, positions and figures are live telemetry data.
        </p>
      </div>

      {/* User */}
      <UserFooter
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
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#ea580c] shadow-sm">
        <Truck className="h-4 w-4 text-white stroke-[2.5]" />
      </div>

      {!compact && (
        <div>
          <p className="font-black text-sm uppercase tracking-tight text-white leading-none">
            SwiftDispatch
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-neutral-400 leading-none">
            OPS / IND-MOD
          </p>
        </div>
      )}
    </div>
  )
}

function NavItem({
  item,
  badge,
  onNavigate,
}: {
  item: NavEntry
  badge?: number
  onNavigate?: () => void
}) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.path}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group flex items-center justify-between rounded-md px-3 py-2 text-xs transition ${
          isActive
            ? "bg-[#22262c] text-white font-semibold"
            : "text-neutral-400 hover:bg-[#1a1e24] hover:text-white"
        }`
      }
    >
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-[11px] text-neutral-500 group-hover:text-neutral-400">
          {item.idx}
        </span>
        <Icon className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-white" />
        <span>{item.name}</span>
      </div>

      {badge !== undefined && badge > 0 && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded bg-[#ea580c] px-1.5 font-mono text-[10px] font-bold text-white">
          {badge}
        </span>
      )}
    </NavLink>
  )
}

function UserFooter({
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
    <div className="border-t border-[#22262c] p-3.5">
      <div className="flex items-center justify-between rounded-md bg-[#1c2026] p-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#ea580c] font-mono text-xs font-bold text-white">
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white leading-tight">{displayName}</p>
            <p className="truncate font-mono text-[10px] uppercase text-neutral-400 leading-tight">
              {displayRole}
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="ml-2 rounded p-1 text-neutral-400 transition hover:bg-[#262b33] hover:text-red-400"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

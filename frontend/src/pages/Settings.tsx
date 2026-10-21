import { useState } from "react"
import {
  Bell,
  ChevronRight,
  LogOut,
  Moon,
  ShieldCheck,
  User,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

export default function Settings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState(true)
  const [emailUpdates, setEmailUpdates] = useState(true)

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-medium text-blue-400">Preferences</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your account credentials and notification preferences.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <div className="border-b border-slate-800 p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/10 p-2">
              <User className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h2 className="font-semibold text-white">Profile</h2>
              <p className="text-xs text-slate-500">Your SwiftDispatch account</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-800">
          <SettingRow
            title="Full name"
            description="The verified name associated with your account"
            value={user?.name || "Not specified"}
          />

          <SettingRow
            title="Email address"
            description="Your login and primary notification address"
            value={user?.email || "Not specified"}
          />

          <SettingRow
            title="User role"
            description="System authorization level verified by the backend"
            value={user?.role || "CUSTOMER"}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <div className="border-b border-slate-800 p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-violet-500/10 p-2">
              <Bell className="h-5 w-5 text-violet-400" />
            </div>
            <div>
              <h2 className="font-semibold text-white">Notifications</h2>
              <p className="text-xs text-slate-500">
                Control how SwiftDispatch keeps you informed
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-800">
          <ToggleRow
            title="Push notifications"
            description="Receive shipment status updates"
            enabled={notifications}
            onChange={setNotifications}
          />

          <ToggleRow
            title="Email updates"
            description="Receive important delivery updates by email"
            enabled={emailUpdates}
            onChange={setEmailUpdates}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <div className="divide-y divide-slate-800">
          <div className="flex w-full items-center justify-between p-5 text-left">
            <div className="flex items-center gap-3">
              <Moon className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-sm font-medium text-white">Appearance</p>
                <p className="mt-1 text-xs text-slate-500">
                  SwiftDispatch is optimized for dark mode
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-400">Dark</span>
          </div>

          <div className="flex w-full items-center justify-between p-5 text-left">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-400" />
              <div>
                <p className="text-sm font-medium text-white">Security & Gateway</p>
                <p className="mt-1 text-xs text-slate-500">
                  Protected with HMAC-SHA256 verified JWT
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-400">Active</span>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-between p-5 text-left transition hover:bg-red-500/5 group"
          >
            <div className="flex items-center gap-3">
              <LogOut className="h-5 w-5 text-red-400" />
              <div>
                <p className="text-sm font-medium text-red-300">Sign out</p>
                <p className="mt-1 text-xs text-slate-500">
                  Terminate session and clear browser credentials
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-red-400 transition" />
          </button>
        </div>
      </section>
    </div>
  )
}

function SettingRow({
  title,
  description,
  value,
}: {
  title: string
  description: string
  value: string
}) {
  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>

      <span className="font-mono text-sm text-slate-300">{value}</span>
    </div>
  )
}

function ToggleRow({
  title,
  description,
  enabled,
  onChange,
}: {
  title: string
  description: string
  enabled: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>

      <button
        type="button"
        onClick={() => onChange(!enabled)}
        aria-label={`${title}: ${enabled ? "on" : "off"}`}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          enabled ? "bg-blue-600" : "bg-slate-700"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            enabled ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  )
}

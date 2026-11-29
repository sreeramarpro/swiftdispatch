import { useState } from "react"
import {
  Check,
  LogOut,
  ShieldCheck,
  User,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

export default function Settings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [emailExceptions, setEmailExceptions] = useState(true)
  const [timezone, setTimezone] = useState("IST (UTC+5:30)")
  const [saved, setSaved] = useState(false)

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="border-b border-[#e2dfd7] pb-5">
        <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
          <span className="inline-block h-2 w-2 bg-[#ea580c]" />
          ■ SET-07 / ACCOUNT SETTINGS
        </div>

        <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
          Account Settings
        </h1>

        <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
          Manage operations profile, dispatch authorization, and alert routing.
        </p>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="rounded-md border border-[#e2dfd7] bg-white p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
          <User className="h-4 w-4 text-[#ea580c]" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
            Profile & Authentication
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
              Full name
            </span>
            <input
              defaultValue={user?.name || "Lena Vos"}
              className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition focus:border-[#ea580c] focus:bg-white"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
              Email
            </span>
            <input
              disabled
              value={user?.email || "lena.vos@swiftdispatch.demo"}
              className="w-full rounded-md border border-[#e2dfd7] bg-[#f4f3ef] px-3 py-2 font-mono text-xs text-neutral-600 outline-none cursor-not-allowed"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
              Timezone
            </span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 font-mono text-xs text-neutral-900 outline-none focus:border-[#ea580c]"
            >
              <option value="IST (UTC+5:30)">IST (UTC+5:30) — Asia/Kolkata</option>
              <option value="CET (UTC+1)">CET (UTC+1) — Europe/Amsterdam</option>
              <option value="UTC">UTC (UTC+0)</option>
            </select>
          </label>

          <div className="flex items-center pt-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={emailExceptions}
                onChange={(e) => setEmailExceptions(e.target.checked)}
                className="h-4 w-4 rounded border-[#e2dfd7] text-[#ea580c] accent-[#ea580c]"
              />
              <span className="text-xs font-medium text-neutral-800">
                Email me on exceptions and critical routing holds
              </span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#e2dfd7] pt-4">
          <div className="font-mono text-[11px] text-neutral-500">
            Authorization Level: <span className="font-bold text-neutral-900">{user?.role || "CUSTOMER"}</span>
          </div>

          <button
            type="submit"
            className="rounded-md bg-[#16191d] px-5 py-2 font-mono text-xs font-semibold text-white transition hover:bg-neutral-800 flex items-center gap-1.5"
          >
            {saved ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Saved Changes
              </>
            ) : (
              "Save changes"
            )}
          </button>
        </div>
      </form>

      {/* System Security & Session Section */}
      <section className="rounded-md border border-[#e2dfd7] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
          <ShieldCheck className="h-4 w-4 text-[#ea580c]" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
            Security & System Session
          </h2>
        </div>

        <div className="mt-4 divide-y divide-[#e2dfd7]">
          <div className="py-3 flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-neutral-900">Session Encryption</p>
              <p className="font-mono text-[11px] text-neutral-500">
                HMAC-SHA256 verified JWT access token
              </p>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#2b4c2b]">
              ACTIVE
            </span>
          </div>

          <div className="py-3 flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-neutral-900">Theme Specification</p>
              <p className="font-mono text-[11px] text-neutral-500">
                SwiftDispatch Industrial Modern (IND-MOD 2.0)
              </p>
            </div>
            <span className="font-mono text-[11px] font-bold text-neutral-700">
              GRAPHITE / STONE
            </span>
          </div>

          <div className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-red-600">Terminate Active Session</p>
              <p className="font-mono text-[11px] text-neutral-500">
                Clear authorization tokens and disconnect WebSocket stream.
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-1.5 font-mono text-xs font-semibold text-red-600 hover:bg-red-100 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

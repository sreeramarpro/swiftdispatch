import { useState } from "react"
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  User as UserIcon,
} from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { ApiClientError } from "../lib/apiClient"
import type { UserRole } from "../types/api"

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register } = useAuth()

  const [isRegisterMode, setIsRegisterMode] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState<UserRole>("USER")

  const redirectPath = (location.state as any)?.from?.pathname || "/dashboard"

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (isRegisterMode) {
        await register({ name, email, password, phone: phone.trim() || undefined, role })
      } else {
        await login({ email, password })
      }
      navigate(redirectPath, { replace: true })
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError("An unexpected error occurred. Please try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  const fillCredentials = (demoEmail: string, demoPass: string) => {
    setIsRegisterMode(false)
    setEmail(demoEmail)
    setPassword(demoPass)
    setError(null)
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] text-[#16191d] font-sans">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Left Telemetry Panel (Industrial Modern Dark Surface) */}
        <section className="relative hidden overflow-hidden bg-[#16191d] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
          {/* Brand block */}
          <div>
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ea580c]">
                <Truck className="h-5 w-5 text-white stroke-[2.5]" />
              </div>
              <div>
                <p className="font-black text-base uppercase tracking-tight text-white leading-none">
                  SwiftDispatch
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-neutral-400 leading-none">
                  OPS / IND-MOD
                </p>
              </div>
            </Link>
          </div>

          {/* Telemetry Graphic & Industrial Heading */}
          <div className="my-auto py-10">
            {/* SVG Schematic diagram */}
            <div className="relative mb-8 h-48 w-full max-w-md">
              <svg
                viewBox="0 0 400 180"
                className="h-full w-full stroke-current"
                fill="none"
              >
                {/* Horizontal grid lines */}
                <line x1="0" y1="30" x2="400" y2="30" stroke="#262b33" strokeWidth="1" />
                <line x1="0" y1="75" x2="400" y2="75" stroke="#262b33" strokeWidth="1" />
                <line x1="0" y1="120" x2="400" y2="120" stroke="#262b33" strokeWidth="1" />
                <line x1="0" y1="165" x2="400" y2="165" stroke="#262b33" strokeWidth="1" />

                {/* Orange Telemetry Line */}
                <polyline
                  points="20,120 100,120 140,45 220,45 260,95 380,95"
                  stroke="#ea580c"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Olive secondary route line */}
                <polyline
                  points="20,165 140,165 180,30 380,30"
                  stroke="#5a7350"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Schematic Square Nodes */}
                <rect x="15" y="115" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />
                <rect x="135" y="40" width="10" height="10" fill="#16191d" stroke="#ea580c" strokeWidth="2" />
                <rect x="215" y="40" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />
                <rect x="375" y="90" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />

                <rect x="15" y="160" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />
                <rect x="175" y="25" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />
                <rect x="375" y="25" width="10" height="10" fill="#16191d" stroke="#ffffff" strokeWidth="2" />
              </svg>
            </div>

            <h1 className="font-black uppercase tracking-tight text-4xl xl:text-5xl text-white leading-[1.05]">
              Freight, engineered
              <br />
              <span className="text-[#ea580c]">to the minute.</span>
            </h1>

            <p className="mt-4 max-w-sm text-xs leading-relaxed text-neutral-400 font-mono uppercase tracking-wider">
              Autonomous dispatch routing, road distance pricing, and live STOMP telemetry.
            </p>
          </div>

          {/* Bottom telemetry indicators */}
          <div className="border-t border-[#262b33] pt-6 grid grid-cols-3 gap-4">
            <div>
              <p className="font-mono text-2xl font-black text-white">14</p>
              <p className="font-mono text-[10px] uppercase text-neutral-400">Active Lanes</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-black text-white">96.4%</p>
              <p className="font-mono text-[10px] uppercase text-neutral-400">On-Time</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-black text-white">312</p>
              <p className="font-mono text-[10px] uppercase text-neutral-400">Carriers</p>
            </div>
          </div>
        </section>

        {/* Right Form Panel (Industrial Modern Warm Stone Surface) */}
        <section className="flex min-h-screen items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md">
            {/* Mobile Brand */}
            <Link to="/" className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#ea580c]">
                <Truck className="h-4 w-4 text-white stroke-[2.5]" />
              </div>
              <span className="font-black text-lg uppercase tracking-tight text-[#16191d]">
                SwiftDispatch
              </span>
            </Link>

            {/* Tag & Header */}
            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
                <span className="inline-block h-2 w-2 bg-[#ea580c]" />
                ■ AUTH-01 / DISPATCH CONSOLE
              </div>

              <h2 className="mt-2 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
                {isRegisterMode ? "Get started with SwiftDispatch" : "Sign in"}
              </h2>

              <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
                {isRegisterMode
                  ? "Register a new account to book shipments and view live telemetry."
                  : "Access the operations console."}
              </p>
            </div>

            {/* Error Banner with class names expected by Playwright */}
            {error && (
              <div className="mt-5 flex items-start gap-3 rounded-md border border-red-500/20 bg-red-500/10 p-3.5 text-xs text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <p className="font-medium text-red-500">{error}</p>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Name for Register */}
              {isRegisterMode && (
                <>
                  <div className="space-y-1">
                    <label htmlFor="name" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                      Full name
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        id="name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rodriguez"
                        className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-4 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="phone" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                      Phone number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-4 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="role" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                      Account Role
                    </label>
                    <select
                      id="role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 px-3 text-xs text-neutral-900 outline-none transition focus:border-[#ea580c]"
                    >
                      <option value="USER">Customer / User (Book & Track)</option>
                      <option value="AGENT">Delivery Agent (Fleet Deliveries)</option>
                      <option value="ADMIN">System Administrator</option>
                    </select>
                  </div>
                </>
              )}

              {/* Email */}
              <div className="space-y-1">
                <label htmlFor="email" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-4 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Password
                  </label>
                  {!isRegisterMode ? (
                    <span className="font-mono text-[11px] text-neutral-400">Forgot password? Contact admin</span>
                  ) : (
                    <span className="font-mono text-[10px] text-neutral-400">Min. 6 chars</span>
                  )}
                </div>

                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-10 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Mode Toggle Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(!isRegisterMode)
                    setError(null)
                  }}
                  className="font-mono text-xs text-[#ea580c] hover:underline"
                >
                  {isRegisterMode ? "Already have an account? Sign in →" : "Don't have an account? Create one →"}
                </button>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c] disabled:opacity-50"
              >
                {loading ? (
                  isRegisterMode ? "Creating account..." : "Signing in..."
                ) : isRegisterMode ? (
                  "Create account"
                ) : (
                  "Sign in"
                )}
                {!loading && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>

            {/* Quick Demo Pre-fill */}
            <div className="mt-6 rounded-md border border-[#e2dfd7] bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-[#ea580c] mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="font-bold text-xs text-neutral-900">Demo Role Credentials</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Click any role below to prefill credentials for instant evaluation:
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fillCredentials("admin@swiftdispatch.com", "AdminPass123!")}
                      className="rounded border border-[#e2dfd7] bg-[#fcfbf9] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-neutral-800 transition hover:border-[#ea580c] hover:bg-[#fff7ed]"
                    >
                      👑 Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => fillCredentials("agent@swiftdispatch.com", "AgentPass123!")}
                      className="rounded border border-[#e2dfd7] bg-[#fcfbf9] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-neutral-800 transition hover:border-[#ea580c] hover:bg-[#fff7ed]"
                    >
                      🚚 Agent
                    </button>
                    <button
                      type="button"
                      onClick={() => fillCredentials("user@swiftdispatch.com", "UserPass123!")}
                      className="rounded border border-[#e2dfd7] bg-[#fcfbf9] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-neutral-800 transition hover:border-[#ea580c] hover:bg-[#fff7ed]"
                    >
                      👤 User
                    </button>
                  </div>
                  <div className="mt-2 font-mono text-[10px] text-neutral-400">
                    Admin: admin@swiftdispatch.com / AdminPass123!
                  </div>
                </div>
              </div>
            </div>

            {/* Sub-links */}
            <div className="mt-8 border-t border-[#e2dfd7] pt-4 flex items-center justify-between font-mono text-[10px] uppercase text-neutral-400">
              <div className="flex gap-3">
                <button onClick={() => setIsRegisterMode(false)} className="hover:text-neutral-700">Login</button>
                <button onClick={() => setIsRegisterMode(true)} className="hover:text-neutral-700">Register</button>
              </div>
              <span>→ CONSOLE</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

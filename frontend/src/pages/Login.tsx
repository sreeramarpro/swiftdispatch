import { useState } from "react"
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Truck,
  User as UserIcon,
} from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { ApiClientError } from "../lib/apiClient"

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
  const [password, setPassword] = useState("")

  const redirectPath = (location.state as any)?.from?.pathname || "/dashboard"

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (isRegisterMode) {
        await register({ name, email, password })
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

  const useDemoAccount = () => {
    setIsRegisterMode(false)
    setEmail("alex@swiftdispatch.com")
    setPassword("Password123!")
    setError(null)
  }

  return (
    <main className="min-h-screen bg-slate-950">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Brand panel */}
        <section className="relative hidden overflow-hidden border-r border-slate-800 lg:flex">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(37,99,235,0.16),transparent_40%)]" />

          <div className="relative z-10 flex w-full flex-col p-10 xl:p-14">
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/20">
                <Truck size={21} strokeWidth={2.5} />
              </div>

              <span className="text-xl font-semibold tracking-tight text-white">
                Swift<span className="text-blue-400">Dispatch</span>
              </span>
            </Link>

            <div className="flex flex-1 items-center">
              <div className="max-w-lg">
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                  <Truck size={23} />
                </div>

                <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white xl:text-5xl">
                  Logistics visibility,
                  <br />
                  <span className="text-blue-400">without the guesswork.</span>
                </h1>

                <p className="mt-6 max-w-md text-base leading-7 text-slate-500">
                  Manage shipments, monitor deliveries, and stay connected with your logistics network from one intelligent platform.
                </p>

                <div className="mt-10 grid grid-cols-2 gap-3">
                  <Feature icon={ShieldCheck} title="Secure" text="Protected access" />
                  <Feature icon={Truck} title="Real-time" text="Live fleet data" />
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-700">© 2026 SwiftDispatch Logistics</p>
          </div>
        </section>

        {/* Login panel */}
        <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-md">
            {/* Mobile logo */}
            <Link to="/" className="mb-12 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600">
                <Truck size={21} strokeWidth={2.5} />
              </div>

              <span className="text-xl font-semibold tracking-tight text-white">
                Swift<span className="text-blue-400">Dispatch</span>
              </span>
            </Link>

            <div>
              <p className="text-sm font-medium text-blue-400">
                {isRegisterMode ? "Create a new account" : "Welcome back"}
              </p>

              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
                {isRegisterMode ? "Get started with SwiftDispatch" : "Sign in to your account"}
              </h2>

              <p className="mt-3 text-sm text-slate-500">
                {isRegisterMode
                  ? "Register to book shipments and monitor real-time deliveries."
                  : "Access your shipments and logistics dashboard."}
              </p>
            </div>

            {/* Error banner */}
            {error && (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <div className="flex-1">
                  <p className="font-medium">{error}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {/* Name (Registration only) */}
              {isRegisterMode && (
                <div>
                  <label htmlFor="name" className="mb-2 block text-sm font-medium text-slate-400">
                    Full name
                  </label>

                  <div className="relative">
                    <UserIcon size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                    <input
                      id="name"
                      type="text"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Alex Rodriguez"
                      className="h-12 w-full rounded-xl border border-slate-800 bg-slate-900/60 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-700 focus:border-blue-500/60 focus:ring-4 focus:ring-blue-500/10"
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-400">
                  Email address
                </label>

                <div className="relative">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="h-12 w-full rounded-xl border border-slate-800 bg-slate-900/60 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-700 focus:border-blue-500/60 focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-medium text-slate-400">
                    Password
                  </label>
                  {!isRegisterMode && (
                    <span className="text-xs text-slate-600">Min. 6 characters</span>
                  )}
                </div>

                <div className="relative">
                  <LockKeyhole size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="h-12 w-full rounded-xl border border-slate-800 bg-slate-900/60 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-700 focus:border-blue-500/60 focus:ring-4 focus:ring-blue-500/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-600 transition hover:text-slate-300"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* Toggle Mode */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(!isRegisterMode)
                    setError(null)
                  }}
                  className="text-xs font-medium text-blue-400 transition hover:text-blue-300"
                >
                  {isRegisterMode ? "Already have an account? Sign in →" : "Don't have an account? Create one →"}
                </button>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    {isRegisterMode ? "Creating account..." : "Signing in..."}
                  </>
                ) : (
                  <>
                    {isRegisterMode ? "Create account" : "Sign in"}
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {/* Demo */}
            <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                  <ShieldCheck size={17} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-300">Quick Demo Account</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Prefill verified customer demo credentials for quick access.
                  </p>

                  <button
                    type="button"
                    onClick={useDemoAccount}
                    className="mt-3 text-xs font-semibold text-blue-400 transition hover:text-blue-300"
                  >
                    Use demo account →
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-8 text-center text-xs text-slate-700">
              By continuing, you agree to the SwiftDispatch terms and privacy policy.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

function Feature({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof ShieldCheck
  title: string
  text: string
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
      <Icon size={18} className="text-blue-400" />
      <p className="mt-4 text-sm font-semibold text-slate-300">{title}</p>
      <p className="mt-1 text-xs text-slate-600">{text}</p>
    </div>
  )
}

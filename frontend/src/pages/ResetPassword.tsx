import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Truck } from "lucide-react"
import { authApi } from "../lib/authApi"
import { ApiClientError } from "../lib/apiClient"

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") || ""

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isTokenInvalid, setIsTokenInvalid] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setLoading(true)

    try {
      await authApi.resetPassword({ token, newPassword: password })
      setSuccess(true)
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
        if (
          err.message.toLowerCase().includes("expired") ||
          err.message.toLowerCase().includes("already") ||
          err.message.toLowerCase().includes("invalid")
        ) {
          setIsTokenInvalid(true)
        }
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError("Unable to reset password. Please try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f3ef] text-[#16191d] font-sans flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ea580c]">
              <Truck className="h-5 w-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <p className="font-black text-sm uppercase tracking-tight text-[#16191d] leading-none">
                SwiftDispatch
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-neutral-400 leading-none">
                PASSWORD RECOVERY
              </p>
            </div>
          </Link>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-6 sm:p-8 shadow-sm">
          {!token ? (
            <div className="text-center py-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#fff1eb] border border-[#fed7aa] text-[#c2410c] mb-4">
                <AlertCircle size={24} />
              </div>

              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ea580c]">
                ■ RECOV-ERR / MISSING PARAM
              </div>

              <h1 className="mt-1 font-black uppercase tracking-tight text-xl text-[#16191d]">
                Invalid or missing reset token
              </h1>

              <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                The password reset link appears incomplete or malformed. Please use the exact link provided in your email or request a new one.
              </p>

              <div className="mt-6">
                <Link
                  to="/forgot-password"
                  className="inline-flex items-center justify-center rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
                >
                  Request a new reset link
                </Link>
              </div>
            </div>
          ) : success ? (
            <div className="text-center py-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#ecf2ea] border border-[#cbdac9] text-[#2b4c2b] mb-4">
                <CheckCircle2 size={24} />
              </div>

              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2b4c2b]">
                ■ RECOV-OK / CREDENTIALS UPDATED
              </div>

              <h1 className="mt-1 font-black uppercase tracking-tight text-xl text-[#16191d]">
                Password reset complete
              </h1>

              <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                Your password has been securely updated. You can now authenticate with your new credentials.
              </p>

              <div className="mt-6">
                <Link
                  to="/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
                >
                  Sign in with new password
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-6">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ea580c]">
                  <span className="inline-block h-2 w-2 bg-[#ea580c]" />
                  ■ RECOV-02 / NEW CREDENTIALS
                </div>

                <h1 className="mt-1.5 font-black uppercase tracking-tight text-2xl text-[#16191d]">
                  Reset your password
                </h1>

                <p className="mt-1 text-xs text-neutral-600">
                  Choose a new strong password for your SwiftDispatch account.
                </p>
              </div>

              {error && (
                <div className="mb-5 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                  <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {isTokenInvalid ? (
                <div className="text-center py-2">
                  <p className="text-xs text-neutral-600 mb-4">
                    This password reset token has expired or has already been consumed.
                  </p>
                  <Link
                    to="/forgot-password"
                    className="inline-flex items-center justify-center rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition"
                  >
                    Request a new reset link
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label htmlFor="password" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                      New password
                    </label>
                    <div className="relative">
                      <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-10 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="confirmPassword" className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                      Confirm password
                    </label>
                    <div className="relative">
                      <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full rounded-md border border-[#e2dfd7] bg-white py-2.5 pl-9 pr-4 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !password}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c] disabled:opacity-50"
                  >
                    {loading ? "Updating password..." : "Set new password"}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="mt-6 border-t border-[#e2dfd7] pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-neutral-500 hover:text-neutral-900 transition"
            >
              <ArrowLeft size={14} />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

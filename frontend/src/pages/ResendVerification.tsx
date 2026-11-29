import { useState } from "react"
import { Link } from "react-router-dom"
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Mail, Truck } from "lucide-react"
import { authApi } from "../lib/authApi"
import { ApiClientError } from "../lib/apiClient"
import { useAuth } from "../context/AuthContext"

export default function ResendVerification() {
  const { user, isAuthenticated } = useAuth()
  const [email, setEmail] = useState(user?.email || "")
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [statusMessage, setStatusMessage] = useState("")
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await authApi.resendVerification({ email })
      setStatusMessage(res.message || "If an unverified account exists for that email address, a new verification link has been sent.")
      setSubmitted(true)
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError("Unable to process request. Please try again later.")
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
                AUTH VERIFICATION
              </p>
            </div>
          </Link>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-6 sm:p-8 shadow-sm">
          {!submitted ? (
            <div>
              <div className="mb-6">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ea580c]">
                  <span className="inline-block h-2 w-2 bg-[#ea580c]" />
                  ■ VERIF-02 / DISPATCH TOKEN
                </div>

                <h1 className="mt-1.5 font-black uppercase tracking-tight text-2xl text-[#16191d]">
                  Resend verification email
                </h1>

                <p className="mt-1 text-xs text-neutral-600">
                  Enter your email address and our notification pipeline will dispatch a fresh verification link.
                </p>
              </div>

              {error && (
                <div className="mb-5 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                  <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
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

                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    "Sending link..."
                  ) : (
                    <>
                      Send verification link
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="text-center py-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#ecf2ea] border border-[#cbdac9] text-[#2b4c2b] mb-4">
                <CheckCircle2 size={24} />
              </div>

              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ea580c]">
                ■ DISPATCHED / PIPELINE ACTIVE
              </div>

              <h2 className="mt-1 font-black uppercase tracking-tight text-xl text-[#16191d]">
                Check your email
              </h2>

              <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                {statusMessage}
              </p>

              <div className="mt-4 rounded-md border border-[#e2dfd7] bg-[#fcfbf9] p-3 text-left font-mono text-[11px] text-neutral-600 space-y-1.5">
                <p className="font-bold text-neutral-900 uppercase">Operational Tips:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>Verification links are valid for <span className="font-bold text-[#ea580c]">24 hours</span>.</li>
                  <li>Check your spam/junk folder if not found in your inbox.</li>
                  <li>Clicking a newer link invalidates previous unconsumed links.</li>
                  <li>
                    <span className="font-bold text-neutral-800">Development mode:</span> Outbound emails are captured locally on port 1025. View links at{" "}
                    <a
                      href="http://127.0.0.1:1026/emails"
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[#ea580c] underline hover:text-[#c2410c]"
                    >
                      http://127.0.0.1:1026/emails
                    </a>.
                  </li>
                </ul>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <Link
                  to={isAuthenticated ? "/dashboard" : "/login"}
                  className="inline-flex w-full items-center justify-center rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
                >
                  {isAuthenticated ? "Return to Dashboard" : "Return to Sign in"}
                </Link>
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-[#e2dfd7] pt-4 text-center">
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-neutral-500 hover:text-neutral-900 transition"
            >
              <ArrowLeft size={14} />
              {isAuthenticated ? "Back to Dashboard" : "Back to Sign in"}
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

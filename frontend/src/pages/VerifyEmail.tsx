import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, Truck } from "lucide-react"
import { authApi } from "../lib/authApi"
import { ApiClientError } from "../lib/apiClient"
import { useAuth } from "../context/AuthContext"

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") || ""
  const { isAuthenticated, markEmailVerified, setSession } = useAuth()

  const [loading, setLoading] = useState(true)
  const [success, setSuccess] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const hasCalledRef = useRef<string | null>(null)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError("No verification token was provided in the link.")
      return
    }

    if (hasCalledRef.current === token) {
      return
    }
    hasCalledRef.current = token

    authApi
      .verifyEmail({ token })
      .then((res) => {
        setSuccess(true)
        setMessage(res.message || "Your email address has been verified successfully.")
        if (res.token && res.user) {
          setSession(res.token, res.user)
        } else {
          markEmailVerified()
        }
      })
      .catch((err: unknown) => {
        if (err instanceof ApiClientError) {
          setError(err.message)
        } else if (err instanceof Error) {
          setError(err.message)
        } else {
          setError("Unable to verify email address. The token may be expired or invalid.")
        }
      })
      .finally(() => {
        setLoading(false)
      })
  }, [token, markEmailVerified, setSession])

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
                SECURITY VERIFICATION
              </p>
            </div>
          </Link>
        </div>

        <div className="rounded-md border border-[#e2dfd7] bg-white p-6 sm:p-8 shadow-sm text-center">
          {loading ? (
            <div className="py-8">
              <div className="mx-auto h-10 w-10 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c] mb-4" />
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ea580c]">
                ■ VALIDATING HASH
              </div>
              <h1 className="mt-1 font-black uppercase tracking-tight text-xl text-[#16191d]">
                Verifying your email...
              </h1>
              <p className="mt-2 text-xs text-neutral-500">
                Validating single-use cryptographic token with SwiftDispatch auth service.
              </p>
            </div>
          ) : success ? (
            <div className="py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-[#ecf2ea] border border-[#cbdac9] text-[#2b4c2b] mb-4">
                <CheckCircle2 size={28} />
              </div>

              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2b4c2b]">
                ■ STATUS / VERIFIED
              </div>

              <h1 className="mt-1 font-black uppercase tracking-tight text-2xl text-[#16191d]">
                Email verified!
              </h1>

              <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                {message} Full access granted to book shipments, configure dispatch routes, and monitor real-time telemetry.
              </p>

              <div className="mt-6">
                <Link
                  to={isAuthenticated ? "/dashboard" : "/login"}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
                >
                  {isAuthenticated ? "Continue to Dashboard" : "Sign in to your account"}
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-[#fff1eb] border border-[#fed7aa] text-[#c2410c] mb-4">
                <AlertCircle size={28} />
              </div>

              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ea580c]">
                ■ GATE / REJECTED
              </div>

              <h1 className="mt-1 font-black uppercase tracking-tight text-2xl text-[#16191d]">
                Verification link expired or invalid
              </h1>

              <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                {error || "This verification link is invalid or has already been used. Verification links expire 24 hours after being sent."}
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  to="/resend-verification"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
                >
                  <RotateCcw size={14} />
                  Resend verification email
                </Link>

                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 font-mono text-xs text-neutral-500 hover:text-neutral-900 transition py-1"
                >
                  <ArrowLeft size={14} />
                  Back to sign in
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

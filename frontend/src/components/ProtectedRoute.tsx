import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { ShieldAlert } from "lucide-react"

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: "ADMIN" | "COURIER" | "CUSTOMER"
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-500" />
          <p className="mt-4 text-xs text-slate-500">Checking authentication...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (requiredRole && user?.role !== requiredRole) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-amber-500/20 bg-amber-500/5 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <ShieldAlert size={24} />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-white">Access Restricted</h2>
          <p className="mt-2 text-sm text-slate-400">
            This section requires <span className="font-semibold text-amber-300">{requiredRole}</span> privileges. You are currently signed in as a <span className="font-semibold text-slate-200">{user?.role}</span>.
          </p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

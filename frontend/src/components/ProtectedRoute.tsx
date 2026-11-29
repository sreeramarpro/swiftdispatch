import { Link, Navigate, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { ArrowRight, ShieldAlert, Truck } from "lucide-react"

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: string
  allowedRoles?: string[]
}

export function ProtectedRoute({ children, requiredRole, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f3ef]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">
            Checking authentication...
          </p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const userRole = (user?.role || "USER").toUpperCase()

  // Check single role restriction
  const isRoleDisallowed =
    (requiredRole && userRole !== requiredRole.toUpperCase()) ||
    (allowedRoles && !allowedRoles.map((r) => r.toUpperCase()).includes(userRole))

  if (isRoleDisallowed) {
    const isAgent = userRole === "AGENT"

    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-md border border-[#fed7aa] bg-[#fff7ed] p-8 text-center text-[#9a3412] shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#ffedd5] text-[#ea580c] mb-3">
            <ShieldAlert size={24} />
          </div>
          <h2 className="text-xl font-bold uppercase tracking-tight text-[#7c2d12]">
            Access Restricted
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#9a3412]">
            {isAgent
              ? "Shipment booking is restricted to customers and administrators. Delivery agents handle pickups, route transit, and proof of delivery."
              : `This section is restricted to authorized roles. You are currently signed in as ${userRole}.`}
          </p>

          {isAgent ? (
            <Link
              to="/agent-deliveries"
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#16191d] px-4 py-2 font-mono text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              <Truck className="h-4 w-4 text-[#ea580c]" />
              Go to My Deliveries <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link
              to="/dashboard"
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white transition hover:bg-[#c2410c]"
            >
              Back to Dashboard
            </Link>
          )}
        </div>
      </div>
    )
  }

  return <>{children}</>
}

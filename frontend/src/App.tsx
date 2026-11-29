import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { AuthProvider } from "./context/AuthContext"
import { ProtectedRoute } from "./components/ProtectedRoute"

import DashboardLayout from "./layouts/DashboardLayout"

import Landing from "./pages/Landing"
import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import TrackShipment from "./pages/TrackShipment"
import Shipments from "./pages/Shipments"
import BookShipment from "./pages/BookShipment"
import Notifications from "./pages/Notifications"
import Admin from "./pages/Admin"
import Settings from "./pages/Settings"
import ProofOfDelivery from "./pages/ProofOfDelivery"
import AgentDeliveries from "./pages/AgentDeliveries"

function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6">
      <div className="text-center">
        <p className="font-mono text-7xl font-black tracking-tight text-neutral-300">404</p>
        <h1 className="mt-4 font-black uppercase tracking-tight text-2xl text-neutral-900">Page not found</h1>
        <p className="mt-2 text-xs text-neutral-500">The requested route was not found on this dispatch console.</p>
        <a href="/dashboard" className="mt-6 inline-flex rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold uppercase text-white transition hover:bg-[#c2410c]">
          Back to dashboard
        </a>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />

          {/* Redirect unsupported auth pages to login */}
          <Route path="/forgot-password"      element={<Navigate to="/login" replace />} />
          <Route path="/reset-password"       element={<Navigate to="/login" replace />} />
          <Route path="/verify-email"         element={<Navigate to="/login" replace />} />
          <Route path="/resend-verification"  element={<Navigate to="/login" replace />} />

          {/* Application workspace */}
          <Route element={<DashboardLayout />}>
            {/* Public tracking */}
            <Route path="/track" element={<TrackShipment />} />

            {/* Authenticated routes */}
            <Route path="/dashboard"        element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/agent-deliveries" element={<ProtectedRoute><AgentDeliveries /></ProtectedRoute>} />
            <Route path="/deliveries"       element={<Navigate to="/agent-deliveries" replace />} />
            <Route path="/shipments"        element={<ProtectedRoute><Shipments /></ProtectedRoute>} />
            <Route path="/book"             element={<ProtectedRoute allowedRoles={["ADMIN", "USER", "CUSTOMER"]}><BookShipment /></ProtectedRoute>} />
            <Route path="/notifications"    element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
            <Route path="/pod"              element={<ProtectedRoute><ProofOfDelivery /></ProtectedRoute>} />
            <Route path="/admin"            element={<ProtectedRoute requiredRole="ADMIN"><Admin /></ProtectedRoute>} />
            <Route path="/settings"         element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="*"                 element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

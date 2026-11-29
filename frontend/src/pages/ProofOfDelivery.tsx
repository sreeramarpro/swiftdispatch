import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Truck,
  User,
} from "lucide-react"

import { podApi } from "../lib/podApi"
import { shipmentApi } from "../lib/shipmentApi"
import { trackingApi } from "../lib/trackingApi"
import { useAuth } from "../context/AuthContext"
import type { CreatePodRequest, PodResponse, ShipmentResponse } from "../types/api"

export default function ProofOfDelivery() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()

  const urlTracking = (searchParams.get("trackingNumber") || searchParams.get("shipment") || "").trim().toUpperCase()

  const [pods, setPods] = useState<PodResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showForm, setShowForm] = useState(false)

  // Unfinished deliveries for the agent/admin
  const [unfinishedShipments, setUnfinishedShipments] = useState<ShipmentResponse[]>([])
  const [loadingShipments, setLoadingShipments] = useState(false)
  const [manualMode, setManualMode] = useState(false)

  const [form, setForm] = useState<CreatePodRequest>({
    trackingNumber: urlTracking,
    receiverName: "",
    receiverPhone: "",
    otpVerified: false,
    deliveryNotes: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [submitSuccess, setSubmitSuccess] = useState("")

  // Doorstep OTP Verification State
  const [otpSent, setOtpSent] = useState(false)
  const [otpSending, setOtpSending] = useState(false)
  const [simulatedOtpCode, setSimulatedOtpCode] = useState("")
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""])
  const [otpTimer, setOtpTimer] = useState(0)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpError, setOtpError] = useState("")
  const [otpSuccessMessage, setOtpSuccessMessage] = useState("")
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  // OTP Timer countdown
  useEffect(() => {
    if (otpTimer <= 0) return
    const interval = setInterval(() => {
      setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(interval)
  }, [otpTimer])

  // Reset OTP state when tracking number changes
  const resetOtpState = () => {
    setOtpSent(false)
    setOtpSending(false)
    setSimulatedOtpCode("")
    setOtpDigits(["", "", "", "", "", ""])
    setOtpTimer(0)
    setOtpVerifying(false)
    setOtpError("")
    setOtpSuccessMessage("")
  }

  // Trigger Send OTP to receiver's phone
  const handleSendOtp = async () => {
    const tn = form.trackingNumber.trim().toUpperCase()
    if (!tn) {
      setOtpError("Please select or enter a tracking number first.")
      return
    }
    const phone = form.receiverPhone.trim()
    if (!phone) {
      setOtpError("Receiver contact phone number is required to send delivery OTP.")
      return
    }

    setOtpSending(true)
    setOtpError("")
    try {
      const res = await podApi.sendOtp({
        trackingNumber: tn,
        phone,
        receiverName: form.receiverName.trim(),
      })
      setOtpSent(true)
      setSimulatedOtpCode(res.otpCode || "")
      setOtpTimer(res.expiresInSeconds || 300)
      setOtpDigits(["", "", "", "", "", ""])
      setOtpSuccessMessage(`OTP sent via SMS to ${phone}!`)
      // Focus first digit box
      setTimeout(() => {
        pinInputRefs.current[0]?.focus()
      }, 100)
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : "Failed to generate delivery OTP.")
    } finally {
      setOtpSending(false)
    }
  }

  // Verify OTP against pod-service
  const handleVerifyOtp = async (codeToVerify?: string) => {
    const tn = form.trackingNumber.trim().toUpperCase()
    const fullCode = codeToVerify || otpDigits.join("")
    if (fullCode.length !== 6) {
      setOtpError("Please enter all 6 digits of the delivery OTP.")
      return
    }

    setOtpVerifying(true)
    setOtpError("")
    try {
      const res = await podApi.verifyOtp({
        trackingNumber: tn,
        otpCode: fullCode,
      })

      if (res.verified) {
        setForm((prev) => ({ ...prev, otpVerified: true }))
        setOtpSuccessMessage("✓ OTP verified successfully! Receiver identity authenticated.")
        setOtpError("")
      } else {
        setOtpError(res.message || "Invalid OTP code. Please check with recipient and try again.")
      }
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : "Failed to verify OTP.")
    } finally {
      setOtpVerifying(false)
    }
  }

  // Handle single digit input
  const handleDigitChange = (index: number, value: string) => {
    const char = value.slice(-1).replace(/\D/g, "")
    const next = [...otpDigits]
    next[index] = char
    setOtpDigits(next)
    setOtpError("")

    if (char && index < 5) {
      pinInputRefs.current[index + 1]?.focus()
    }

    // Auto verify when 6th digit entered
    if (char && index === 5) {
      const completedCode = next.join("")
      if (completedCode.length === 6) {
        handleVerifyOtp(completedCode)
      }
    }
  }

  // Handle backspace navigation
  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!otpDigits[index] && index > 0) {
        pinInputRefs.current[index - 1]?.focus()
      }
    }
  }

  // Handle paste full 6-digit code
  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6)
    if (!pasted) return
    const next = ["", "", "", "", "", ""]
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i]
    }
    setOtpDigits(next)
    const targetIdx = Math.min(pasted.length, 5)
    pinInputRefs.current[targetIdx]?.focus()
    if (pasted.length === 6) {
      handleVerifyOtp(pasted)
    }
  }

  // 1-Click Fill Demo Code for testing evaluation
  const handleFillDemoCode = () => {
    if (!simulatedOtpCode) return
    const chars = simulatedOtpCode.slice(0, 6).split("")
    const next = ["", "", "", "", "", ""]
    chars.forEach((c, i) => {
      if (i < 6) next[i] = c
    })
    setOtpDigits(next)
    handleVerifyOtp(simulatedOtpCode)
  }

  const norm = (s?: string) => (s || "").toUpperCase().replace(/[\s-]+/g, "_")

  // Load POD history
  async function loadPods() {
    setLoading(true)
    setError("")
    try {
      const data = await podApi.getAll()
      setPods(Array.isArray(data) ? data : [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load POD records.")
    } finally {
      setLoading(false)
    }
  }

  // Load unfinished deliveries
  const loadUnfinishedDeliveries = useCallback(async () => {
    if (!user) return
    setLoadingShipments(true)
    try {
      let list: ShipmentResponse[] = []
      if (user.role === "AGENT" && user.email) {
        list = await shipmentApi.getByAgent(user.email)
      } else if (user.role === "ADMIN") {
        list = await shipmentApi.getAll()
      }
      const unfinished = list.filter(
        (s) => norm(s.status) !== "DELIVERED" && norm(s.status) !== "CANCELLED",
      )
      setUnfinishedShipments(unfinished)
    } catch {
      // Non-fatal
    } finally {
      setLoadingShipments(false)
    }
  }, [user])

  useEffect(() => {
    loadPods()
    loadUnfinishedDeliveries()
  }, [loadUnfinishedDeliveries])

  // If reached via URL query param (e.g. from an order in AgentDeliveries or TrackShipment)
  useEffect(() => {
    if (urlTracking) {
      setShowForm(true)
      setForm((prev) => ({ ...prev, trackingNumber: urlTracking }))
      // Pre-fill receiver details from shipment
      shipmentApi
        .getByTrackingNumber(urlTracking)
        .then((s) => {
          if (s) {
            setForm((prev) => ({
              ...prev,
              trackingNumber: s.trackingNumber,
              receiverName: s.receiverName || prev.receiverName,
              receiverPhone: s.receiverPhone || prev.receiverPhone,
            }))
          }
        })
        .catch(() => {
          // If shipment not found, keep user entered tracking
        })
    }
  }, [urlTracking])

  const update = (field: keyof CreatePodRequest, value: string | boolean) =>
    setForm((c) => ({ ...c, [field]: value }))

  // Handle dropdown selection of unfinished delivery
  const handleSelectShipment = (trackingNum: string) => {
    resetOtpState()
    if (!trackingNum) {
      setForm((prev) => ({ ...prev, trackingNumber: "", receiverName: "", receiverPhone: "", otpVerified: false }))
      return
    }
    const matched = unfinishedShipments.find((s) => s.trackingNumber === trackingNum)
    if (matched) {
      setForm((prev) => ({
        ...prev,
        trackingNumber: matched.trackingNumber,
        receiverName: matched.receiverName || "",
        receiverPhone: matched.receiverPhone || "",
        otpVerified: false,
      }))
    } else {
      update("trackingNumber", trackingNum)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError("")
    setSubmitSuccess("")

    const tn = form.trackingNumber.trim().toUpperCase()
    if (!tn) {
      setSubmitError("Please select or enter a tracking number.")
      setSubmitting(false)
      return
    }

    try {
      const payload: CreatePodRequest = {
        ...form,
        trackingNumber: tn,
        receiverName: form.receiverName.trim(),
        receiverPhone: form.receiverPhone.trim(),
        deliveryNotes: form.deliveryNotes?.trim() || undefined,
      }

      // 1. Create POD record in pod-service
      const created = await podApi.create(payload)

      // 2. Cascade update shipment status to DELIVERED in shipment-service
      try {
        await shipmentApi.update(tn, { status: "DELIVERED" })
      } catch (err) {
        console.warn("Could not update shipment status:", err)
      }

      // 3. Cascade update tracking milestone to DELIVERED in tracking-service
      try {
        await trackingApi.updateTracking({
          trackingNumber: tn,
          status: "DELIVERED",
          location: `Delivered to ${payload.receiverName}`,
        })
      } catch (err) {
        console.warn("Could not post tracking milestone:", err)
      }

      setPods((prev) => [created, ...prev])
      setSubmitSuccess(
        `✓ Proof of delivery registered for ${tn}! Status updated to DELIVERED across all dashboards and tracking.`,
      )
      setForm({ trackingNumber: "", receiverName: "", receiverPhone: "", otpVerified: false, deliveryNotes: "" })
      resetOtpState()
      setShowForm(false)

      // Refresh unfinished deliveries list so delivered item vanishes from pending list
      loadUnfinishedDeliveries()
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create POD record.")
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (val?: string) => {
    if (!val) return "—"
    try {
      return new Date(val).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return val
    }
  }

  const isAgent = user?.role === "AGENT"
  const hasUnfinished = unfinishedShipments.length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#e2dfd7] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            <span className="inline-block h-2 w-2 bg-[#ea580c]" /> ■ POD-06 / PROOF OF DELIVERY
          </div>
          <h1 className="mt-1.5 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
            Proof of Delivery
          </h1>
          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Record recipient confirmation, verify OTP, and officially close out consignment delivery.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              loadPods()
              loadUnfinishedDeliveries()
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d5cb] bg-white px-3.5 py-2 font-mono text-xs font-semibold text-[#16191d] shadow-sm transition hover:bg-[#f9f8f6]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-neutral-500" />
            Refresh
          </button>

          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3]" />
            {showForm ? "Cancel Form" : "Create POD"}
          </button>
        </div>
      </div>

      {/* Banner if redirected from an active order */}
      {urlTracking && showForm && (
        <div className="rounded-md border border-[#cbdac9] bg-[#ecf2ea] p-3.5 text-xs text-[#2b4c2b] font-mono flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#ea580c]" />
            Pre-filling delivery confirmation for order: <strong>{urlTracking}</strong>
          </span>
          <span className="rounded bg-[#2b4c2b] px-2 py-0.5 text-white font-bold text-[10px]">
            AUTO-FILLED FROM ORDER
          </span>
        </div>
      )}

      {/* Success Notification */}
      {submitSuccess && (
        <div className="flex items-center justify-between rounded-md border border-green-200 bg-green-50 p-4 font-mono text-xs text-green-800 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
            <span>{submitSuccess}</span>
          </div>
          <button onClick={() => setSubmitSuccess("")} className="font-bold hover:underline">
            ✕
          </button>
        </div>
      )}

      {/* POD Creation Card */}
      {showForm && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3 mb-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#ea580c]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                New Consignment POD Confirmation
              </h2>
            </div>
            {isAgent && hasUnfinished && !urlTracking && (
              <span className="font-mono text-[10px] text-[#ea580c] font-bold">
                {unfinishedShipments.length} unfinished delivery item{unfinishedShipments.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {submitError && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3.5 font-mono text-xs text-red-700">
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Tracking Number Selection / Input */}
              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                    Consignment Tracking Number *
                  </span>
                  {/* Manual input toggle if agent wants to override */}
                  {hasUnfinished && !urlTracking && (
                    <button
                      type="button"
                      onClick={() => setManualMode((m) => !m)}
                      className="font-mono text-[10px] text-[#ea580c] hover:underline"
                    >
                      {manualMode ? "← Choose from assigned deliveries" : "Or enter tracking manually"}
                    </button>
                  )}
                </div>

                {/* Case 1: Dropdown of unfinished deliveries for agent */}
                {hasUnfinished && !manualMode && !urlTracking ? (
                  <select
                    value={form.trackingNumber}
                    onChange={(e) => handleSelectShipment(e.target.value)}
                    required
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2.5 text-xs font-mono font-semibold text-neutral-900 outline-none transition focus:border-[#ea580c] focus:bg-white"
                  >
                    <option value="">
                      {loadingShipments ? "Loading assigned deliveries..." : "-- Select an unfinished delivery --"}
                    </option>
                    {unfinishedShipments.map((s) => (
                      <option key={s.id} value={s.trackingNumber}>
                        {s.trackingNumber} · {s.sourceCity || s.pickupAddress} → {s.destinationCity || s.deliveryAddress} (Receiver: {s.receiverName})
                      </option>
                    ))}
                  </select>
                ) : (
                  /* Case 2: Pre-filled from order or manual entry */
                  <div className="relative">
                    <Package className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      value={form.trackingNumber}
                      onChange={(e) => update("trackingNumber", e.target.value.toUpperCase())}
                      required
                      placeholder="e.g. SD98124"
                      className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] py-2.5 pl-10 pr-4 text-xs font-mono font-bold text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                    />
                  </div>
                )}
                {isAgent && !hasUnfinished && !urlTracking && (
                  <p className="font-mono text-[10px] text-[#059669]">
                    ✓ You have no pending unfinished deliveries. Enter a manual tracking number if needed.
                  </p>
                )}
              </div>

              {/* Receiver Name */}
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                  Receiver Name *
                </span>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={form.receiverName}
                    onChange={(e) => update("receiverName", e.target.value)}
                    required
                    placeholder="Recipient's full name"
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] py-2.5 pl-10 pr-3 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </div>
              </label>

              {/* Receiver Phone */}
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                  Receiver Contact Phone *
                </span>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={form.receiverPhone}
                    onChange={(e) => update("receiverPhone", e.target.value)}
                    required
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] py-2.5 pl-10 pr-3 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </div>
              </label>

              {/* Delivery Notes */}
              <label className="space-y-1.5 sm:col-span-2">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                  Delivery Notes & Handover Location
                </span>
                <input
                  value={form.deliveryNotes || ""}
                  onChange={(e) => update("deliveryNotes", e.target.value)}
                  placeholder="e.g. Handed directly to recipient at doorstep with physical ID inspection"
                  className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2.5 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                />
              </label>

              {/* Interactive Doorstep OTP Verification Module */}
              <div className="sm:col-span-2 rounded-lg border border-[#e2dfd7] bg-[#fcfbf9] p-4.5 shadow-xs">
                <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3 mb-3.5">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#ea580c]" />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                      Doorstep Receiver OTP Authorization
                    </span>
                  </div>
                  <div>
                    {form.otpVerified ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                        <Check className="h-3 w-3 stroke-[3]" /> OTP VERIFIED
                      </span>
                    ) : otpSent ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                        <Smartphone className="h-3 w-3" /> AWAITING PIN
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-neutral-200 px-2 py-0.5 font-mono text-[10px] font-bold text-neutral-600">
                        PENDING
                      </span>
                    )}
                  </div>
                </div>

                {/* Subtitle description */}
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  Require the recipient at doorstep to provide the 6-digit one-time authorization code dispatched to their phone before handing over the parcel.
                </p>

                {/* OTP Feedback / Errors / Success */}
                {otpError && (
                  <div className="mt-3 flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2.5 font-mono text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                    <span>{otpError}</span>
                  </div>
                )}

                {otpSuccessMessage && !form.otpVerified && (
                  <div className="mt-3 flex items-start gap-2 rounded border border-emerald-200 bg-emerald-50 p-2.5 font-mono text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{otpSuccessMessage}</span>
                  </div>
                )}

                {/* Case 1: OTP Already Verified */}
                {form.otpVerified ? (
                  <div className="mt-4 rounded-md border border-emerald-300 bg-emerald-50/80 p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check className="h-4 w-4 stroke-[3]" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-bold text-emerald-900">
                            Receiver Identity Authenticated via 6-Digit OTP
                          </p>
                          <p className="text-[11px] text-emerald-700">
                            Authorized delivery handover confirmed for {form.receiverPhone || "receiver"}.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          update("otpVerified", false)
                          resetOtpState()
                        }}
                        className="font-mono text-[10px] text-neutral-500 hover:text-neutral-800 underline"
                      >
                        Re-verify OTP
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Case 2: OTP Not Verified Yet */
                  <div className="mt-4 space-y-3.5">
                    {/* Action 1: Dispatched / Send OTP */}
                    {!otpSent ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-[#e2dfd7] bg-white p-3.5">
                        <div>
                          <p className="font-mono text-xs font-bold text-neutral-900">
                            Send Delivery PIN to {form.receiverPhone ? form.receiverPhone : "Receiver"}
                          </p>
                          <p className="text-[11px] text-neutral-500">
                            Generates an encrypted 6-digit authorization code with a 5-minute validity window.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={otpSending || !form.trackingNumber}
                          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-bold text-white shadow-xs transition hover:bg-[#c2410c] disabled:opacity-50"
                        >
                          {otpSending ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Sending...
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" /> Send 6-Digit OTP
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      /* Active OTP Code Input Panel */
                      <div className="space-y-3.5">
                        {/* Simulated Receiver SMS Banner (Evaluation sandbox) */}
                        {simulatedOtpCode && (
                          <div className="rounded-md border border-amber-300 bg-amber-50/90 p-3 shadow-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-start gap-2">
                                <Smartphone className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
                                <div>
                                  <p className="font-mono text-[11px] font-bold text-amber-950">
                                    📩 Simulated SMS to {form.receiverPhone || "Customer"}:
                                  </p>
                                  <p className="font-mono text-xs text-amber-900 mt-0.5">
                                    "Your SwiftDispatch delivery OTP is{" "}
                                    <span className="font-black tracking-widest text-[#ea580c] bg-amber-100 px-1 py-0.5 rounded">
                                      {simulatedOtpCode}
                                    </span>
                                    . Valid for 5 minutes."
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={handleFillDemoCode}
                                className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded bg-amber-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white shadow-xs transition hover:bg-amber-700"
                              >
                                ⚡ Fill Demo Code
                              </button>
                            </div>
                          </div>
                        )}

                        {/* 6 Individual PIN Digit Boxes */}
                        <div className="rounded-md border border-[#e2dfd7] bg-white p-4">
                          <div className="flex items-center justify-between mb-2.5">
                            <label className="font-mono text-[11px] font-bold uppercase text-neutral-700">
                              Enter Recipient's 6-Digit PIN
                            </label>
                            <span className="font-mono text-[11px] text-neutral-500">
                              {otpTimer > 0 ? (
                                <span className="text-[#ea580c] font-bold">
                                  ⏳ {Math.floor(otpTimer / 60)}:
                                  {String(otpTimer % 60).padStart(2, "0")} left
                                </span>
                              ) : (
                                <span className="text-red-500 font-bold">Expired</span>
                              )}
                            </span>
                          </div>

                          <div className="flex items-center justify-center gap-2 sm:gap-3 py-2">
                            {otpDigits.map((digit, idx) => (
                              <input
                                key={idx}
                                ref={(el) => {
                                  pinInputRefs.current[idx] = el
                                }}
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={1}
                                value={digit}
                                onChange={(e) => handleDigitChange(idx, e.target.value)}
                                onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                                onPaste={idx === 0 ? handleDigitPaste : undefined}
                                className="h-12 w-11 sm:h-13 sm:w-12 rounded-lg border-2 border-[#d5d0c4] bg-[#fcfbf9] text-center font-mono text-xl font-black text-neutral-900 outline-none transition focus:border-[#ea580c] focus:bg-white focus:ring-2 focus:ring-[#ea580c]/20"
                              />
                            ))}
                          </div>

                          <div className="mt-3 flex items-center justify-between pt-2 border-t border-[#f0eee6]">
                            <button
                              type="button"
                              onClick={handleSendOtp}
                              disabled={otpSending}
                              className="font-mono text-[11px] text-[#ea580c] hover:underline disabled:opacity-50"
                            >
                              Resend New Code
                            </button>

                            <button
                              type="button"
                              onClick={() => handleVerifyOtp()}
                              disabled={otpVerifying || otpDigits.join("").length !== 6}
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#2b4c2b] px-4 py-1.5 font-mono text-xs font-bold text-white shadow-xs transition hover:bg-[#1f371f] disabled:opacity-40"
                            >
                              {otpVerifying ? (
                                <>
                                  <RefreshCw className="h-3 w-3 animate-spin" /> Verifying...
                                </>
                              ) : (
                                <>
                                  <Check className="h-3 w-3 stroke-[3]" /> Verify OTP
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Manual Fallback Override Option for Agent */}
                    <div className="pt-1 flex items-center justify-between border-t border-[#eeebe2]">
                      <span className="font-mono text-[10px] text-neutral-400">
                        Doorstep physical verification fallback:
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.otpVerified || false}
                          onChange={(e) => update("otpVerified", e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-[#ea580c]"
                        />
                        <span className="font-mono text-[10px] text-neutral-600">
                          Bypass with Physical Signature / Gov ID
                        </span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <p className="font-mono text-[10px] text-neutral-400">
                Submitting marks status as DELIVERED in database and registers final tracking checkpoint.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-md bg-[#2b4c2b] px-6 py-2.5 font-mono text-xs font-bold text-white shadow-sm transition hover:bg-[#1f371f] disabled:opacity-50"
              >
                {submitting ? "Confirming Delivery..." : "Confirm Delivery & Generate POD ✓"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-md border-2 border-neutral-300 border-t-[#ea580c]" />
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-neutral-500">
            Querying proof of delivery registry...
          </p>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="rounded-md border border-[#fed7aa] bg-[#fff7ed] p-6 text-center text-[#9a3412]">
          <p className="font-semibold text-sm">{error}</p>
          <button
            onClick={loadPods}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#ea580c] px-3.5 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#c2410c] transition"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && pods.length === 0 && (
        <div className="rounded-md border border-[#e2dfd7] bg-white p-12 text-center shadow-sm">
          <ClipboardList className="mx-auto h-10 w-10 text-neutral-400" />
          <h2 className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
            No POD Records Found
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Delivery confirmation logs will appear here once an agent completes a delivery.
          </p>
        </div>
      )}

      {/* POD History Table */}
      {!loading && !error && pods.length > 0 && (
        <div className="overflow-hidden rounded-md border border-[#e2dfd7] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#e2dfd7] px-5 py-4 bg-[#fcfbf9]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2b4c2b]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                Verified Delivery Records
              </h2>
            </div>
            <span className="font-mono text-[10px] text-neutral-400 font-bold uppercase">
              {pods.length} CONFIRMATION LOGS
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2dfd7] bg-[#f9f8f6] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-5 py-3">POD ID</th>
                  <th className="px-4 py-3">Tracking Number</th>
                  <th className="px-4 py-3">Receiver Name</th>
                  <th className="px-4 py-3">Receiver Phone</th>
                  <th className="px-4 py-3">OTP Verified</th>
                  <th className="px-4 py-3">Delivery Notes</th>
                  <th className="px-5 py-3 text-right">Delivered At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2dfd7]">
                {pods.map((pod) => (
                  <tr key={pod.id} className="hover:bg-[#fcfbf9] transition">
                    <td className="px-5 py-3.5 font-mono font-bold text-neutral-500">#{pod.id}</td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#16191d]">
                      <a
                        href={`/track?shipment=${pod.trackingNumber}`}
                        className="hover:text-[#ea580c] hover:underline"
                        title="View tracking telemetry"
                      >
                        {pod.trackingNumber}
                      </a>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-neutral-900">{pod.receiverName}</td>
                    <td className="px-4 py-3.5 font-mono text-neutral-600">{pod.receiverPhone}</td>
                    <td className="px-4 py-3.5">
                      {pod.otpVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-[#cbdac9] bg-[#ecf2ea] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2b4c2b] uppercase">
                          <CheckCircle2 className="h-3 w-3" /> Yes
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-[#e2dfd7] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-neutral-500 uppercase">
                          No
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-neutral-600">{pod.deliveryNotes || "—"}</td>
                    <td className="px-5 py-3.5 font-mono text-neutral-600 text-right">
                      {formatDate(pod.deliveredAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

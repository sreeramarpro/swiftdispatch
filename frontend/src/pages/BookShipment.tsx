import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Package,
  Scale,
  Truck,
  User,
} from "lucide-react"
import { shipmentApi } from "../lib/shipmentApi"
import { notificationApi } from "../lib/notificationApi"
import type { PricingQuoteResponse, ShipmentResponse } from "../types/api"

const deliveryOptions = [
  {
    id: "standard",
    name: "Standard",
    description: "3–5 business days",
    multiplier: 1.0,
  },
  {
    id: "express",
    name: "Express",
    description: "1–2 business days",
    multiplier: 1.5,
  },
  {
    id: "priority",
    name: "Priority",
    description: "Same day delivery",
    multiplier: 2.0,
  },
]

export default function BookShipment() {
  const navigate = useNavigate()
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], [])

  const [form, setForm] = useState({
    sender: "",
    recipient: "",
    origin: "",
    destination: "",
    weight: 2,
    speed: "standard",
    pickupDate: todayStr,
  })

  const [booked, setBooked] = useState(false)
  const [trackingNumber, setTrackingNumber] = useState("")
  const [bookedShipment, setBookedShipment] = useState<ShipmentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [quote, setQuote] = useState<PricingQuoteResponse | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)

  const update = (field: string, value: string | number) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const selectedOption = deliveryOptions.find(
    (option) => option.id === form.speed,
  )!

  const isPastDate = Boolean(form.pickupDate && form.pickupDate < todayStr)

  // Fetch dynamic route-based price quote from backend
  useEffect(() => {
    if (!form.origin.trim() || !form.destination.trim()) {
      setQuote(null)
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      try {
        setQuoteLoading(true)
        const q = await shipmentApi.getQuote({
          pickupAddress: form.origin.trim(),
          deliveryAddress: form.destination.trim(),
          weight: Number(form.weight) || 1.0,
          speed: selectedOption.name.toLowerCase(),
        })
        if (active) {
          setQuote(q)
        }
      } catch (err: unknown) {
        if (active) {
          setQuote(null)
        }
      } finally {
        if (active) {
          setQuoteLoading(false)
        }
      }
    }, 350)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [form.origin, form.destination, form.weight, selectedOption.name])

  const fallbackPrice = useMemo(() => {
    return Math.round((120 + form.weight * 28) * selectedOption.multiplier)
  }, [form.weight, selectedOption])

  const displayPrice = quote ? Math.round(quote.finalPrice) : fallbackPrice

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (isPastDate) {
      setError("Pickup date cannot be in the past.")
      return
    }

    setLoading(true)
    setError("")

    try {
      const newShipment = await shipmentApi.create({
        senderName: form.sender.trim() || undefined,
        senderAddress: form.origin.trim() || form.sender.trim() || "Main Distribution Hub",
        recipientName: form.recipient.trim() || undefined,
        recipientAddress: form.destination.trim() || form.recipient.trim() || "Recipient Delivery Address",
        weight: Number(form.weight) || 1.0,
        speed: selectedOption.name,
        pickupDate: form.pickupDate || todayStr,
      })

      try {
        await notificationApi.create({
          title: "Shipment booking confirmed",
          message: `${newShipment.trackingNumber} has been successfully registered.`,
          type: "system",
        })
      } catch (notifErr) {
        // Notification creation is best-effort and shouldn't block booking confirmation
      }

      setBookedShipment(newShipment)
      setTrackingNumber(newShipment.trackingNumber)
      setBooked(true)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to book shipment. Please try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  if (booked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-950 p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" />
          </div>

          <p className="mt-6 text-sm font-medium text-emerald-400">
            Booking confirmed
          </p>

          <h1 className="mt-2 text-3xl font-semibold text-white">
            Your shipment is ready
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Your shipment has been added to SwiftDispatch with verified road-route pricing.
          </p>

          <div className="mt-6 space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Tracking number
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-wide text-white">
                {trackingNumber}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 text-left">
              <div>
                <span className="text-xs text-slate-500">Route Distance</span>
                <p className="text-sm font-semibold text-white">
                  {bookedShipment?.routeDistanceKm || quote?.routeDistanceKm || "—"} km
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Confirmed Price</span>
                <p className="text-sm font-semibold text-emerald-400">
                  ₹{bookedShipment?.finalPrice || displayPrice}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => navigate(`/track?shipment=${trackingNumber}`)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-blue-500"
            >
              Track shipment
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              onClick={() => navigate("/shipments")}
              className="flex flex-1 items-center justify-center rounded-xl border border-slate-800 px-5 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
            >
              View shipments
            </button>
          </div>

          <button
            onClick={() => {
              setBooked(false)
              setBookedShipment(null)
              setForm({
                sender: "",
                recipient: "",
                origin: "",
                destination: "",
                weight: 2,
                speed: "standard",
                pickupDate: todayStr,
              })
              setQuote(null)
            }}
            className="mt-5 text-sm text-slate-500 transition hover:text-white"
          >
            Book another shipment
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          to="/dashboard"
          className="mb-3 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <p className="text-sm font-medium text-blue-400">New shipment</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
          Book a shipment
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter the shipment details, road route, and choose your delivery speed.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-500/10 p-2">
                <User className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white">
                  Sender & recipient
                </h2>
                <p className="text-xs text-slate-500">
                  Who is sending and receiving the package?
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-medium text-slate-400">
                  Sender name
                </span>
                <input
                  value={form.sender}
                  onChange={(event) => update("sender", event.target.value)}
                  placeholder="Your name"
                  required
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-medium text-slate-400">
                  Recipient name
                </span>
                <input
                  value={form.recipient}
                  onChange={(event) => update("recipient", event.target.value)}
                  placeholder="Recipient name"
                  required
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-violet-500/10 p-2">
                <MapPin className="h-5 w-5 text-violet-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white">Route</h2>
                <p className="text-xs text-slate-500">
                  Where should the shipment travel? (e.g. Mumbai, Hyderabad, Bengaluru)
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-medium text-slate-400">
                  Pickup location
                </span>
                <input
                  value={form.origin}
                  onChange={(event) => update("origin", event.target.value)}
                  placeholder="e.g. Mumbai"
                  required
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-medium text-slate-400">
                  Delivery location
                </span>
                <input
                  value={form.destination}
                  onChange={(event) =>
                    update("destination", event.target.value)
                  }
                  placeholder="e.g. Hyderabad"
                  required
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-2">
                <Package className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white">Package details</h2>
                <p className="text-xs text-slate-500">
                  Tell us about what you're shipping.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-slate-300">
                  <Scale className="h-4 w-4 text-slate-500" />
                  Package weight
                </span>
                <span className="font-semibold text-white">
                  {form.weight} kg
                </span>
              </div>

              <input
                type="range"
                min="1"
                max="25"
                step="1"
                value={form.weight}
                onChange={(event) =>
                  update("weight", Number(event.target.value))
                }
                className="mt-4 w-full accent-blue-500"
              />

              <div className="mt-1 flex justify-between text-[11px] text-slate-600">
                <span>1 kg</span>
                <span>25 kg</span>
              </div>
            </div>

            <label className="mt-6 block space-y-2">
              <span className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <CalendarDays className="h-4 w-4" />
                Pickup date
              </span>
              <input
                type="date"
                min={todayStr}
                value={form.pickupDate}
                onChange={(event) =>
                  update("pickupDate", event.target.value)
                }
                required
                className={`w-full rounded-xl border bg-slate-900 px-4 py-3 text-sm text-white outline-none ${
                  isPastDate
                    ? "border-red-500 focus:border-red-500"
                    : "border-slate-800 focus:border-blue-500"
                }`}
              />
              {isPastDate && (
                <p className="mt-1 text-xs text-red-400">
                  Pickup date cannot be in the past. Please select today or a future date.
                </p>
              )}
            </label>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-orange-500/10 p-2">
                <Truck className="h-5 w-5 text-orange-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white">Delivery speed</h2>
                <p className="text-xs text-slate-500">
                  Choose how quickly it should arrive.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {deliveryOptions.map((option) => {
                const selected = form.speed === option.id

                return (
                  <button
                    type="button"
                    key={option.id}
                    onClick={() => update("speed", option.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-blue-500 bg-blue-500/10"
                        : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                    }`}
                  >
                    <p className="text-sm font-medium text-white">
                      {option.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {option.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-950 p-5 lg:sticky lg:top-6">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Booking summary
          </p>

          <div className="mt-5 space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Package</span>
              <span className="text-white">{form.weight} kg</span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Delivery</span>
              <span className="text-white">{selectedOption.name}</span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Route</span>
              <span className="max-w-[160px] truncate text-right text-white">
                {form.origin || "—"} → {form.destination || "—"}
              </span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Road Distance</span>
              <span className="text-white">
                {quoteLoading ? (
                  <span className="text-blue-400">Calculating...</span>
                ) : quote ? (
                  `${quote.routeDistanceKm} km`
                ) : (
                  "—"
                )}
              </span>
            </div>
          </div>

          {quote?.fareBreakdown && (
            <div className="mt-4 space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/40 p-3 text-xs">
              <p className="font-medium text-slate-400">Fare Breakdown</p>
              <div className="flex justify-between text-slate-400">
                <span>Base fare</span>
                <span>₹{quote.fareBreakdown.baseFare}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Distance fare ({quote.fareBreakdown.distanceKm} km)</span>
                <span>₹{quote.fareBreakdown.distanceFare}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Weight surcharge ({quote.fareBreakdown.weightKg} kg)</span>
                <span>₹{quote.fareBreakdown.weightSurcharge}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Speed multiplier ({quote.fareBreakdown.speed})</span>
                <span>{quote.fareBreakdown.speedMultiplier}x</span>
              </div>
            </div>
          )}

          <div className="my-5 border-t border-slate-800" />

          <p className="text-xs text-slate-500">
            {quote ? "Verified Road Price" : "Estimated price"}
          </p>
          <p className="mt-1 text-3xl font-semibold text-white">₹{displayPrice}</p>

          <button
            type="submit"
            disabled={loading || isPastDate}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Booking shipment..." : "Confirm booking"}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>

          <p className="mt-3 text-center text-[11px] leading-5 text-slate-500">
            {quote
              ? "Authoritative pricing calculated using road-route distance."
              : "Enter origin and destination to see verified road-route pricing."}
          </p>
        </aside>
      </form>
    </div>
  )
}




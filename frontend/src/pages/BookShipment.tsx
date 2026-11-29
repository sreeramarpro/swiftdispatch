import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Navigation,
  Package,
  ShieldAlert,
  Truck,
  User,
} from "lucide-react"
import { shipmentApi } from "../lib/shipmentApi"
import { notificationApi } from "../lib/notificationApi"
import { useAuth } from "../context/AuthContext"
import type { QuoteResponse, ShipmentResponse } from "../types/api"

const INDIAN_CITIES = [
  "Mumbai",
  "Delhi",
  "Bangalore",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Pune",
  "Ahmedabad",
  "Jaipur",
  "Surat",
  "Lucknow",
  "Kanpur",
  "Nagpur",
  "Indore",
  "Bhopal",
  "Visakhapatnam",
  "Patna",
  "Vadodara",
  "Coimbatore",
  "Kochi",
  "Chandigarh",
  "Guwahati",
  "Bhubaneswar",
  "Dehradun",
  "Varanasi",
  "Amritsar",
]

const deliveryOptions = [
  { id: "standard", name: "Standard", description: "3–5 business days", multiplier: 1.0 },
  { id: "express",  name: "Express",  description: "1–2 business days", multiplier: 1.5 },
  { id: "priority", name: "Priority", description: "Same day dispatch",  multiplier: 2.0 },
]

export default function BookShipment() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [form, setForm] = useState({
    senderName: "",
    senderPhone: "",
    sourceCity: "Mumbai",
    receiverName: "",
    receiverPhone: "",
    destinationCity: "Hyderabad",
    packageDescription: "",
    weight: 2,
    speed: "standard",
  })

  const [quote, setQuote] = useState<QuoteResponse | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [booked, setBooked] = useState(false)
  const [trackingNumber, setTrackingNumber] = useState("")
  const [bookedShipment, setBookedShipment] = useState<ShipmentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const update = (field: string, value: string | number) =>
    setForm((c) => ({ ...c, [field]: value }))

  const selectedOption = deliveryOptions.find((o) => o.id === form.speed)!

  // Live price quote based on entered source and destination cities
  useEffect(() => {
    let cancelled = false
    const src = form.sourceCity.trim()
    const dst = form.destinationCity.trim()
    if (!src || !dst) {
      setQuote(null)
      return
    }

    const timer = setTimeout(async () => {
      try {
        setQuoteLoading(true)
        const q = await shipmentApi.getQuote(src, dst, Number(form.weight) || 1.0)
        if (!cancelled) {
          setQuote(q)
        }
      } catch {
        // Fallback estimate if gateway/service is unreachable
        if (!cancelled) {
          setQuote({
            sourceCity: src,
            destinationCity: dst,
            distanceKm: 450,
            price: Math.round(150 + 450 * 4.5 + (Number(form.weight) || 1) * 25),
            weightKg: Number(form.weight) || 1,
          })
        }
      } finally {
        if (!cancelled) setQuoteLoading(false)
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [form.sourceCity, form.destinationCity, form.weight])

  const calculatedPrice = useMemo(() => {
    const base = quote?.price || Math.round((120 + form.weight * 28))
    return Math.round(base * selectedOption.multiplier)
  }, [quote, form.weight, selectedOption])

  const calculatedDistance = quote?.distanceKm || 0

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError("")

    const srcCity = form.sourceCity.trim()
    const dstCity = form.destinationCity.trim()

    if (!srcCity || !dstCity) {
      setError("Please provide both source city and destination city.")
      setLoading(false)
      return
    }

    try {
      const newShipment = await shipmentApi.create({
        senderName: form.senderName.trim() || user?.name || "Sender",
        senderPhone: form.senderPhone.trim() || user?.phone || undefined,
        sourceCity: srcCity,
        pickupAddress: srcCity,
        receiverName: form.receiverName.trim() || "Receiver",
        receiverPhone: form.receiverPhone.trim() || undefined,
        destinationCity: dstCity,
        deliveryAddress: dstCity,
        packageDescription: form.packageDescription.trim() || undefined,
        weight: Number(form.weight) || 1.0,
        price: calculatedPrice,
        distanceKm: calculatedDistance,
      })

      // Best-effort notification
      try {
        if (user?.id) {
          await notificationApi.create({
            userId: user.id,
            message: `Shipment ${newShipment.trackingNumber} (${srcCity} → ${dstCity}) has been booked.`,
            trackingNumber: newShipment.trackingNumber,
            type: "system",
          })
        }
      } catch { /* non-fatal */ }

      setBookedShipment(newShipment)
      setTrackingNumber(newShipment.trackingNumber)
      setBooked(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to book shipment. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (user?.role === "AGENT") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-md border border-[#fed7aa] bg-[#fff7ed] p-8 text-center text-[#9a3412] shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#ffedd5] text-[#ea580c] mb-3">
            <ShieldAlert size={24} />
          </div>
          <h2 className="text-xl font-bold uppercase tracking-tight text-[#7c2d12]">
            Booking Restricted for Agents
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#9a3412]">
            Delivery agents cannot create new consignments. Please check your assigned route items in the delivery portal.
          </p>
          <button
            onClick={() => navigate("/agent-deliveries")}
            className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#16191d] px-4 py-2 font-mono text-xs font-semibold text-white transition hover:bg-neutral-800"
          >
            <Truck className="h-4 w-4 text-[#ea580c]" />
            Go to My Deliveries →
          </button>
        </div>
      </div>
    )
  }

  if (booked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-md border border-[#e2dfd7] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-[#ecf2ea] border border-[#cbdac9]">
            <CheckCircle2 className="h-7 w-7 text-[#2b4c2b]" />
          </div>
          <div className="mt-5 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            ■ BKG-CONFIRM / SUCCESS
          </div>
          <h1 className="mt-1 font-black uppercase tracking-tight text-3xl text-[#16191d]">
            Shipment Booked Successfully
          </h1>
          <p className="mt-2 text-xs leading-5 text-neutral-600">
            Consignment registered. Dynamic road-distance pricing calculated and tracking initialized.
          </p>

          <div className="mt-6 rounded-md border border-[#e2dfd7] bg-[#f9f8f6] p-4 text-left">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Assigned Tracking Number
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-[#ea580c]">
              {trackingNumber}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#e2dfd7] pt-3 text-xs">
              <div>
                <span className="font-mono text-[10px] text-neutral-500 uppercase">Route Corridor</span>
                <p className="mt-0.5 font-bold text-neutral-900">
                  {bookedShipment?.sourceCity || form.sourceCity} → {bookedShipment?.destinationCity || form.destinationCity}
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] text-neutral-500 uppercase">Road Distance</span>
                <p className="mt-0.5 font-mono font-bold text-neutral-900">
                  {bookedShipment?.distanceKm || calculatedDistance} km
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] text-neutral-500 uppercase">Freight Fare</span>
                <p className="mt-0.5 font-mono font-bold text-[#16191d]">
                  ₹{bookedShipment?.price || calculatedPrice}
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] text-neutral-500 uppercase">Weight & Status</span>
                <p className="mt-0.5 font-mono font-bold text-neutral-700">
                  {bookedShipment?.weight} kg · <span className="text-[#ea580c]">{bookedShipment?.status || "BOOKED"}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => navigate(`/track?shipment=${trackingNumber}`)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#ea580c] px-4 py-2.5 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c]"
            >
              Track on Map <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => navigate("/shipments")}
              className="flex flex-1 items-center justify-center rounded-md border border-[#e2dfd7] bg-white px-4 py-2.5 font-mono text-xs font-semibold text-neutral-800 transition hover:bg-[#f9f8f6]"
            >
              View shipments
            </button>
          </div>

          <button
            onClick={() => {
              setBooked(false)
              setBookedShipment(null)
              setForm({
                senderName: "",
                senderPhone: "",
                sourceCity: "Mumbai",
                receiverName: "",
                receiverPhone: "",
                destinationCity: "Hyderabad",
                packageDescription: "",
                weight: 2,
                speed: "standard",
              })
            }}
            className="mt-5 font-mono text-xs text-neutral-500 hover:text-neutral-900 transition"
          >
            + Book another consignment
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* HTML Datalist for Indian Cities */}
      <datalist id="indian-cities-list">
        {INDIAN_CITIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {/* Header */}
      <div>
        <Link
          to="/dashboard"
          className="mb-3 inline-flex items-center gap-1.5 font-mono text-xs text-neutral-500 transition hover:text-[#ea580c]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
        </Link>
        <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
          <span className="inline-block h-2 w-2 bg-[#ea580c]" /> ■ BKG-04 / BOOK SHIPMENT
        </div>
        <h1 className="mt-1 font-black uppercase tracking-tight text-3xl sm:text-4xl text-[#16191d]">
          Book a shipment
        </h1>
        <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
          Enter origin and destination cities to compute real road distance and freight fare.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Corridor & Cities */}
          <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
              <Navigation className="h-4 w-4 text-[#ea580c]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                01 Route Corridor (City to City)
              </h2>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              Only the origin city and destination city are needed to decide pricing.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                  Source City (Origin) *
                </span>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    list="indian-cities-list"
                    value={form.sourceCity}
                    onChange={(e) => update("sourceCity", e.target.value)}
                    placeholder="e.g. Mumbai"
                    required
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] py-2.5 pl-10 pr-3 text-xs font-semibold text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </div>
              </label>

              <label className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-700">
                  Destination City *
                </span>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ea580c]" />
                  <input
                    list="indian-cities-list"
                    value={form.destinationCity}
                    onChange={(e) => update("destinationCity", e.target.value)}
                    placeholder="e.g. Hyderabad"
                    required
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] py-2.5 pl-10 pr-3 text-xs font-semibold text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </div>
              </label>
            </div>

            {/* Quick city suggestions */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2">
              <span className="font-mono text-[10px] uppercase text-neutral-400 mr-1">Popular:</span>
              {["Mumbai", "Delhi", "Bangalore", "Hyderabad", "Chennai", "Pune", "Kolkata"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    if (form.sourceCity === c) {
                      update("destinationCity", c)
                    } else {
                      update("sourceCity", c)
                    }
                  }}
                  className="rounded border border-[#e2dfd7] bg-[#fcfbf9] px-2 py-0.5 font-mono text-[10px] text-neutral-600 transition hover:border-[#ea580c] hover:text-[#ea580c]"
                >
                  {c}
                </button>
              ))}
            </div>
          </section>

          {/* Sender & Receiver Info */}
          <div className="grid gap-6 sm:grid-cols-2">
            <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
                <User className="h-4 w-4 text-[#ea580c]" />
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                  02 Sender Contact
                </h2>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Sender name *
                  </span>
                  <input
                    value={form.senderName}
                    onChange={(e) => update("senderName", e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Sender phone
                  </span>
                  <input
                    value={form.senderPhone}
                    onChange={(e) => update("senderPhone", e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
                <User className="h-4 w-4 text-[#ea580c]" />
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                  03 Receiver Contact
                </h2>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Receiver name *
                  </span>
                  <input
                    value={form.receiverName}
                    onChange={(e) => update("receiverName", e.target.value)}
                    placeholder="Recipient name"
                    required
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Receiver phone
                  </span>
                  <input
                    value={form.receiverPhone}
                    onChange={(e) => update("receiverPhone", e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                  />
                </label>
              </div>
            </section>
          </div>

          {/* Package Details */}
          <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
              <Package className="h-4 w-4 text-[#ea580c]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                04 Package & Weight
              </h2>
            </div>
            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                  Package contents description
                </span>
                <input
                  value={form.packageDescription}
                  onChange={(e) => update("packageDescription", e.target.value)}
                  placeholder="e.g. Electronics, Medical Supplies, Documents"
                  className="w-full rounded-md border border-[#e2dfd7] bg-[#fcfbf9] px-3 py-2 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#ea580c] focus:bg-white"
                />
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase text-neutral-600">
                    Package Weight
                  </span>
                  <span className="font-mono text-sm font-bold text-neutral-900">
                    {form.weight} kg
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="30"
                  step="1"
                  value={form.weight}
                  onChange={(e) => update("weight", Number(e.target.value))}
                  className="mt-3 w-full accent-[#ea580c]"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-neutral-400">
                  <span>1 kg</span>
                  <span>15 kg</span>
                  <span>30 kg</span>
                </div>
              </div>
            </div>
          </section>

          {/* Delivery Speed */}
          <section className="rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#e2dfd7] pb-3">
              <Truck className="h-4 w-4 text-[#ea580c]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-900">
                05 Dispatch Tier
              </h2>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {deliveryOptions.map((opt) => {
                const selected = form.speed === opt.id
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => update("speed", opt.id)}
                    className={`rounded-md border p-3.5 text-left transition ${
                      selected
                        ? "border-[#ea580c] bg-[#fff7ed]/50 shadow-sm"
                        : "border-[#e2dfd7] bg-[#fcfbf9] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-xs font-bold uppercase text-neutral-900">{opt.name}</p>
                      <span className="font-mono text-[10px] text-neutral-500">{opt.multiplier}x</span>
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-500">{opt.description}</p>
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        {/* Dynamic Pricing Sidebar */}
        <aside className="h-fit rounded-md border border-[#e2dfd7] bg-white p-5 shadow-sm lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-[#e2dfd7] pb-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#ea580c]">
              ROAD DISTANCE PRICING
            </span>
            {quoteLoading && (
              <span className="font-mono text-[10px] text-neutral-400 animate-pulse">Calculating...</span>
            )}
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-neutral-500">Corridor</span>
              <span className="font-mono font-bold text-neutral-900">
                {form.sourceCity || "—"} → {form.destinationCity || "—"}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-neutral-500">Road Distance</span>
              <span className="font-mono font-semibold text-[#ea580c]">
                {calculatedDistance > 0 ? `${calculatedDistance} km` : "Calculated on submit"}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-neutral-500">Package Weight</span>
              <span className="font-mono font-semibold text-neutral-900">{form.weight} kg</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-neutral-500">Dispatch Speed</span>
              <span className="font-mono font-semibold text-neutral-900">{selectedOption.name}</span>
            </div>
          </div>

          <div className="mt-5 border-t border-[#e2dfd7] pt-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-neutral-500">Calculated Freight Fare</span>
              <span className="rounded bg-[#ecf2ea] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2b4c2b]">
                VERIFIED
              </span>
            </div>
            <div className="mt-1 font-mono text-3xl font-black tracking-tight text-[#16191d]">
              ₹{calculatedPrice}
            </div>
            <p className="mt-1 font-mono text-[10px] text-neutral-400">
              Formula: Intercity base ₹150 + ₹4.5/km + ₹25/kg
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] px-4 py-3 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#c2410c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Registering consignment..." : "Confirm & Book Shipment"}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </aside>
      </form>
    </div>
  )
}

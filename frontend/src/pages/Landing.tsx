import { ArrowRight, Box, CheckCircle2, Compass, MapPin, Package, Radio, ShieldCheck, Truck } from "lucide-react"
import { Link } from "react-router-dom"

const features = [
  {
    icon: Compass,
    title: "Live Tracking Telemetry",
    description: "Follow every consignment with real-time GPS coordinates and STOMP WebSocket streams.",
  },
  {
    icon: Radio,
    title: "Instant Corridors & Holds",
    description: "Real-time exception logging, border checkpoint clearances, and delay advisories.",
  },
  {
    icon: ShieldCheck,
    title: "Cryptographic Security",
    description: "Role-based HMAC-SHA256 authenticated access and single-use token verification.",
  },
]

const stats = [
  { value: "99.9%", label: "Platform uptime" },
  { value: "< 2 min", label: "Telemetry refresh" },
  { value: "24/7", label: "Dispatch visibility" },
]

export default function Landing() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#16191d] text-white font-sans">
      {/* Navigation */}
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8 border-b border-[#22262c]">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ea580c]">
            <Truck size={20} strokeWidth={2.5} className="text-white" />
          </div>

          <div>
            <span className="font-black text-lg uppercase tracking-tight text-white leading-none">
              Swift<span className="text-[#ea580c]">Dispatch</span>
            </span>
            <p className="font-mono text-[9px] uppercase tracking-widest text-neutral-400 leading-none mt-0.5">
              OPS / IND-MOD
            </p>
          </div>
        </Link>

        <div className="hidden items-center gap-8 font-mono text-xs uppercase tracking-wider text-neutral-400 md:flex">
          <a href="#features" className="transition hover:text-white">
            Features
          </a>
          <a href="#platform" className="transition hover:text-white">
            Platform
          </a>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="hidden rounded-md px-4 py-2 font-mono text-xs font-semibold uppercase text-neutral-300 transition hover:text-white sm:block"
          >
            Sign in
          </Link>

          <Link
            to="/dashboard"
            className="rounded-md bg-[#ea580c] px-4 py-2 font-mono text-xs font-semibold uppercase text-white transition hover:bg-[#c2410c]"
          >
            Open dashboard
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-6 pb-24 pt-20 lg:px-8 lg:pb-32 lg:pt-28">
        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded border border-[#262b33] bg-[#1c2026] px-3.5 py-1.5 font-mono text-xs text-neutral-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="uppercase tracking-wider">Active Multi-Corridor Telemetry</span>
          </div>

          <h1 className="font-black uppercase tracking-tight text-5xl sm:text-6xl lg:text-7xl text-white leading-[1.02]">
            Every shipment.
            <br />
            <span className="text-[#ea580c]">Every moment.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-sm sm:text-base leading-7 text-neutral-400">
            Industrial freight routing with road-distance pricing, real-time STOMP telemetry, and automated courier dispatch.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/dashboard"
              className="group flex w-full items-center justify-center gap-2 rounded-md bg-[#ea580c] px-6 py-3 font-mono text-xs font-semibold uppercase text-white shadow-sm transition hover:bg-[#c2410c] sm:w-auto"
            >
              Explore the platform
              <ArrowRight
                size={15}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

            <Link
              to="/track"
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#262b33] bg-[#1c2026] px-6 py-3 font-mono text-xs font-semibold uppercase text-neutral-200 transition hover:bg-[#22262c] sm:w-auto"
            >
              <Package size={15} />
              Track a shipment
            </Link>
          </div>
        </div>

        {/* Dashboard preview card in Industrial Modern style */}
        <div className="relative z-10 mx-auto mt-16 max-w-5xl">
          <div className="overflow-hidden rounded-md border border-[#262b33] bg-[#16191d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#262b33] bg-[#1c2026] px-5 py-3">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-neutral-600" />
                <div className="h-2.5 w-2.5 rounded-full bg-neutral-600" />
                <div className="h-2.5 w-2.5 rounded-full bg-neutral-600" />
                <span className="ml-3 font-mono text-xs text-neutral-400">
                  SWIFTDISPATCH / OPS-01
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase text-[#ea580c]">
                ● LIVE TELEMETRY
              </span>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-3 bg-[#f4f3ef] text-[#16191d]">
              {[
                ["Active shipments", "240", "↑ 12 vs Wed"],
                ["On-time rate", "96.4%", "Target 95.0%"],
                ["Freight value", "₹4.82M", "Road 41% Ocean 33%"],
              ].map(([label, value, change]) => (
                <div
                  key={label}
                  className="rounded-md border border-[#e2dfd7] bg-white p-4"
                >
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    {label}
                  </p>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-black text-[#16191d]">
                      {value}
                    </span>
                    <span className="font-mono text-[11px] text-[#ea580c]">
                      {change}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#e2dfd7] bg-[#f4f3ef] p-5">
              <div className="rounded-md border border-[#e2dfd7] bg-white p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#fff7ed] text-[#ea580c]">
                    <MapPin size={20} />
                  </div>
                  <div>
                    <p className="font-bold text-xs text-neutral-900">
                      Bengaluru Hub ──◆── Hyderabad Central
                    </p>
                    <p className="font-mono text-[11px] text-neutral-500">
                      Live Courier GPS Marker Position Active
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#2b4c2b] bg-[#ecf2ea] px-2.5 py-1 rounded">
                  ● IN TRANSIT
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section id="platform" className="border-y border-[#262b33] bg-[#1c2026]">
        <div className="mx-auto grid max-w-7xl divide-y divide-[#262b33] px-6 py-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:px-8">
          {stats.map((stat) => (
            <div key={stat.label} className="px-6 py-4 text-center">
              <p className="font-mono text-3xl font-black text-white">
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-neutral-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#ea580c]">
            ■ ARCHITECTURE / PLATFORM
          </p>

          <h2 className="mt-2 font-black uppercase tracking-tight text-3xl sm:text-4xl text-white">
            Visibility from pickup to doorstep.
          </h2>

          <p className="mt-3 text-sm leading-6 text-neutral-400">
            SwiftDispatch synchronizes road pricing engines, WebSocket telemetry streams, and security verification into a single control surface.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <div
                key={feature.title}
                className="rounded-md border border-[#262b33] bg-[#1c2026] p-6 transition hover:border-[#ea580c]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ea580c]/10 text-[#ea580c]">
                  <Icon size={18} />
                </div>

                <h3 className="mt-5 font-mono text-sm font-bold uppercase tracking-wider text-white">
                  {feature.title}
                </h3>

                <p className="mt-2 text-xs leading-5 text-neutral-400">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#262b33] px-6 py-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 font-mono text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Box size={14} className="text-[#ea580c]" />
            <span>SwiftDispatch Logistics Platform</span>
          </div>

          <div className="flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-400" />
            <span>Active Telemetry Engine · 2026</span>
          </div>
        </div>
      </footer>
    </main>
  )
}

import { ArrowRight, Box, CheckCircle2, MapPin, Package, Radio, ShieldCheck, Truck } from "lucide-react"
import { Link } from "react-router-dom"

const features = [
  {
    icon: MapPin,
    title: "Live tracking",
    description: "Follow every shipment with real-time location and delivery updates.",
  },
  {
    icon: Radio,
    title: "Instant updates",
    description: "Stay informed as your package moves through every stage of delivery.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by design",
    description: "Authentication and protected services keep your shipment data safe.",
  },
]

const stats = [
  { value: "99.9%", label: "Platform uptime" },
  { value: "< 2 min", label: "Tracking refresh" },
  { value: "24/7", label: "Shipment visibility" },
]

function Landing() {
  return (
    <main className="min-h-screen overflow-hidden bg-slate-950">
      {/* Navigation */}
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/20">
            <Truck size={21} strokeWidth={2.5} />
          </div>

          <span className="text-xl font-semibold tracking-tight">
            Swift<span className="text-blue-400">Dispatch</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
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
            className="hidden rounded-lg px-4 py-2 text-sm font-medium text-slate-300 transition hover:text-white sm:block"
          >
            Sign in
          </Link>

          <Link
            to="/dashboard"
            className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            Open dashboard
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-6 pb-24 pt-20 lg:px-8 lg:pb-32 lg:pt-28">
        <div className="absolute left-1/2 top-0 -z-0 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-blue-600/10 blur-[120px]" />

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 px-4 py-2 text-sm text-slate-300 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-lg shadow-emerald-400/50" />
            Real-time logistics platform
          </div>

          <h1 className="text-5xl font-semibold leading-[1.05] tracking-[-0.04em] text-white sm:text-6xl lg:text-7xl">
            Every shipment.
            <br />
            <span className="text-blue-400">Every moment.</span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-400">
            Track shipments, monitor deliveries, and keep customers informed
            with one intelligent logistics platform.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/dashboard"
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-600/20 transition hover:bg-blue-500 sm:w-auto"
            >
              Explore the platform
              <ArrowRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

            <Link
              to="/track"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-700 hover:bg-slate-900 sm:w-auto"
            >
              <Package size={17} />
              Track a shipment
            </Link>
          </div>
        </div>

        {/* Dashboard preview */}
        <div className="relative z-10 mx-auto mt-20 max-w-5xl">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/40">
            <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-4">
              <div className="h-2.5 w-2.5 rounded-full bg-slate-700" />
              <div className="h-2.5 w-2.5 rounded-full bg-slate-700" />
              <div className="h-2.5 w-2.5 rounded-full bg-slate-700" />
              <span className="ml-3 text-xs text-slate-500">
                SwiftDispatch / Dashboard
              </span>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-3">
              {[
                ["Active shipments", "24", "↑ 12%"],
                ["In transit", "18", "↑ 8%"],
                ["Delivered", "142", "↑ 24%"],
              ].map(([label, value, change]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-5"
                >
                  <p className="text-sm text-slate-500">{label}</p>
                  <div className="mt-3 flex items-end justify-between">
                    <span className="text-3xl font-semibold text-white">
                      {value}
                    </span>
                    <span className="text-xs font-medium text-emerald-400">
                      {change}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mx-5 mb-5 flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                  <MapPin size={23} />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-300">
                  Live tracking map
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Real-time courier locations
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section id="platform" className="border-y border-slate-900 bg-slate-950/80">
        <div className="mx-auto grid max-w-7xl divide-y divide-slate-900 px-6 py-8 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:px-8">
          {stats.map((stat) => (
            <div key={stat.label} className="px-6 py-5 text-center">
              <p className="text-2xl font-semibold tracking-tight text-white">
                {stat.value}
              </p>
              <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-24 lg:px-8 lg:py-32">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-400">
            BUILT FOR MODERN LOGISTICS
          </p>

          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Visibility from pickup to doorstep.
          </h2>

          <p className="mt-5 text-base leading-7 text-slate-400">
            SwiftDispatch connects shipment operations, real-time telemetry,
            and customer notifications into a single experience.
          </p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-slate-800 bg-slate-900/40 p-7 transition hover:-translate-y-1 hover:border-slate-700 hover:bg-slate-900/70"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                  <Icon size={21} />
                </div>

                <h3 className="mt-6 text-lg font-semibold text-white">
                  {feature.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 px-6 py-8 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Box size={15} />
            <span>SwiftDispatch Logistics</span>
          </div>

          <div className="flex items-center gap-2">
            <CheckCircle2 size={14} />
            <span>Real-time delivery intelligence</span>
          </div>
        </div>
      </footer>
    </main>
  )
}

export default Landing

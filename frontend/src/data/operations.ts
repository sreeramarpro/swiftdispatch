export const fleetStats = [
  {
    label: "Active couriers",
    value: "38",
    change: "+6 today",
  },
  {
    label: "Vehicles on route",
    value: "31",
    change: "81.6% fleet",
  },
  {
    label: "Deliveries today",
    value: "184",
    change: "+14.2%",
  },
  {
    label: "Average delivery",
    value: "94.8%",
    change: "+2.6%",
  },
]

export const couriers = [
  {
    id: "C-1042",
    name: "Rahul Mehta",
    vehicle: "SwiftVan · KA 05 MN 4821",
    status: "On route",
    location: "NH 65 · Telangana",
    deliveries: 8,
    completion: 72,
  },
  {
    id: "C-1087",
    name: "Arjun Rao",
    vehicle: "SwiftVan · TS 09 AB 1834",
    status: "On route",
    location: "Hyderabad",
    deliveries: 11,
    completion: 91,
  },
  {
    id: "C-1124",
    name: "Vikram Singh",
    vehicle: "SwiftTruck · MH 12 QX 7210",
    status: "Available",
    location: "Pune Hub",
    deliveries: 0,
    completion: 0,
  },
  {
    id: "C-1168",
    name: "Karan Patel",
    vehicle: "SwiftVan · GJ 01 RT 4482",
    status: "On route",
    location: "Mumbai–Pune Highway",
    deliveries: 7,
    completion: 64,
  },
  {
    id: "C-1201",
    name: "Aditya Kumar",
    vehicle: "SwiftVan · DL 04 CY 9021",
    status: "Break",
    location: "Delhi Hub",
    deliveries: 6,
    completion: 58,
  },
]

export const operationalAlerts = [
  {
    id: "1",
    severity: "warning",
    title: "Delivery running behind schedule",
    message: "SD-48291 is approximately 18 minutes behind its planned route.",
    time: "8 min ago",
  },
  {
    id: "2",
    severity: "info",
    title: "Courier entered delivery zone",
    message: "C-1087 has entered the Hyderabad delivery zone.",
    time: "14 min ago",
  },
  {
    id: "3",
    severity: "success",
    title: "Route completed",
    message: "C-1098 completed all assigned deliveries for the current route.",
    time: "27 min ago",
  },
]

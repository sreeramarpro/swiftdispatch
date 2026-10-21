export type ShipmentStatus =
  | "In Transit"
  | "Delivered"
  | "Out for Delivery"
  | "Processing"

export interface Shipment {
  id: string
  trackingNumber: string
  origin: string
  destination: string
  status: ShipmentStatus
  eta: string
  progress: number
  updated: string
}

export const shipments: Shipment[] = [
  {
    id: "1",
    trackingNumber: "SD-48291",
    origin: "Mumbai",
    destination: "Hyderabad",
    status: "In Transit",
    eta: "Tomorrow, 2:30 PM",
    progress: 68,
    updated: "8 min ago",
  },
  {
    id: "2",
    trackingNumber: "SD-48276",
    origin: "Chennai",
    destination: "Bengaluru",
    status: "Delivered",
    eta: "Sep 15, 4:42 PM",
    progress: 100,
    updated: "Yesterday",
  },
  {
    id: "3",
    trackingNumber: "SD-48263",
    origin: "Pune",
    destination: "Mumbai",
    status: "Out for Delivery",
    eta: "Today, 5:15 PM",
    progress: 91,
    updated: "12 min ago",
  },
  {
    id: "4",
    trackingNumber: "SD-48251",
    origin: "Delhi",
    destination: "Jaipur",
    status: "Processing",
    eta: "Sep 18, 11:00 AM",
    progress: 24,
    updated: "34 min ago",
  },
  {
    id: "5",
    trackingNumber: "SD-48240",
    origin: "Kochi",
    destination: "Chennai",
    status: "In Transit",
    eta: "Sep 18, 6:30 PM",
    progress: 54,
    updated: "21 min ago",
  },
]

export const activityData = [
  { day: "Mon", shipments: 18 },
  { day: "Tue", shipments: 24 },
  { day: "Wed", shipments: 21 },
  { day: "Thu", shipments: 29 },
  { day: "Fri", shipments: 25 },
  { day: "Sat", shipments: 32 },
  { day: "Sun", shipments: 27 },
]

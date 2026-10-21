import type { Shipment } from "./shipments"

export interface TrackingData {
  trackingNumber: string
  status: Shipment["status"]
  progress: number
  eta: string
  origin: string
  destination: string
  distanceRemaining: string
  lastUpdated: string
  courier: {
    name: string
    vehicle: string
  }
  routeCoordinates: [number, number][]
  courierLocation: [number, number]
  timeline: {
    title: string
    location: string
    time: string
    completed: boolean
    current?: boolean
  }[]
}

export const trackingData: Record<string, TrackingData> = {
  "SD-48291": {
    trackingNumber: "SD-48291",
    status: "In Transit",
    progress: 68,
    eta: "Tomorrow, 2:30 PM",
    origin: "Mumbai",
    destination: "Hyderabad",
    distanceRemaining: "486 km",
    lastUpdated: "8 minutes ago",
    courier: {
      name: "Rahul Mehta",
      vehicle: "SwiftVan · KA 05 MN 4821",
    },
    routeCoordinates: [
      [19.076, 72.8777],
      [18.5204, 73.8567],
      [17.6599, 75.9064],
      [17.385, 78.4867],
    ],
    courierLocation: [18.35, 78.2],
    timeline: [
      {
        title: "Shipment picked up",
        location: "Mumbai Distribution Center",
        time: "Sep 15 · 08:42 AM",
        completed: true,
      },
      {
        title: "Departed from origin",
        location: "Mumbai, Maharashtra",
        time: "Sep 15 · 11:18 AM",
        completed: true,
      },
      {
        title: "In transit",
        location: "NH 65 · Telangana",
        time: "Today · 09:52 AM",
        completed: true,
        current: true,
      },
      {
        title: "Out for delivery",
        location: "Hyderabad Delivery Hub",
        time: "Tomorrow · 10:00 AM",
        completed: false,
      },
      {
        title: "Delivered",
        location: "Hyderabad, Telangana",
        time: "Tomorrow · 02:30 PM",
        completed: false,
      },
    ],
  },

  "SD-48276": {
    trackingNumber: "SD-48276",
    status: "Delivered",
    progress: 100,
    eta: "Sep 15, 4:42 PM",
    origin: "Chennai",
    destination: "Bengaluru",
    distanceRemaining: "0 km",
    lastUpdated: "Yesterday",
    courier: {
      name: "Arjun Rao",
      vehicle: "SwiftVan · TN 38 AB 2714",
    },
    routeCoordinates: [
      [13.0827, 80.2707],
      [12.9716, 79.1599],
      [12.9141, 78.628],
      [12.9716, 77.5946],
    ],
    courierLocation: [12.9716, 77.5946],
    timeline: [
      {
        title: "Shipment picked up",
        location: "Chennai Distribution Center",
        time: "Sep 14 · 08:15 AM",
        completed: true,
      },
      {
        title: "Departed from origin",
        location: "Chennai, Tamil Nadu",
        time: "Sep 14 · 10:30 AM",
        completed: true,
      },
      {
        title: "In transit",
        location: "NH 48 · Karnataka",
        time: "Sep 15 · 01:20 PM",
        completed: true,
      },
      {
        title: "Out for delivery",
        location: "Bengaluru Delivery Hub",
        time: "Sep 15 · 03:10 PM",
        completed: true,
      },
      {
        title: "Delivered",
        location: "Bengaluru, Karnataka",
        time: "Sep 15 · 04:42 PM",
        completed: true,
        current: true,
      },
    ],
  },

  "SD-48263": {
    trackingNumber: "SD-48263",
    status: "Out for Delivery",
    progress: 91,
    eta: "Today, 5:15 PM",
    origin: "Pune",
    destination: "Mumbai",
    distanceRemaining: "18 km",
    lastUpdated: "12 minutes ago",
    courier: {
      name: "Vikram Singh",
      vehicle: "SwiftVan · MH 12 QR 6418",
    },
    routeCoordinates: [
      [18.5204, 73.8567],
      [18.65, 73.8],
      [19.0176, 73.957],
      [19.076, 72.8777],
    ],
    courierLocation: [19.0176, 73.957],
    timeline: [
      {
        title: "Shipment picked up",
        location: "Pune Distribution Center",
        time: "Today · 07:20 AM",
        completed: true,
      },
      {
        title: "Departed from origin",
        location: "Pune, Maharashtra",
        time: "Today · 08:05 AM",
        completed: true,
      },
      {
        title: "In transit",
        location: "Mumbai–Pune Expressway",
        time: "Today · 11:40 AM",
        completed: true,
      },
      {
        title: "Out for delivery",
        location: "Mumbai Delivery Hub",
        time: "Today · 03:30 PM",
        completed: true,
        current: true,
      },
      {
        title: "Delivered",
        location: "Mumbai, Maharashtra",
        time: "Today · 05:15 PM",
        completed: false,
      },
    ],
  },

  "SD-48251": {
    trackingNumber: "SD-48251",
    status: "Processing",
    progress: 24,
    eta: "Sep 18, 11:00 AM",
    origin: "Delhi",
    destination: "Jaipur",
    distanceRemaining: "240 km",
    lastUpdated: "34 minutes ago",
    courier: {
      name: "Karan Patel",
      vehicle: "SwiftVan · DL 01 CX 9284",
    },
    routeCoordinates: [
      [28.6139, 77.209],
      [28.2, 76.9],
      [27.7, 76.8],
      [26.9124, 75.7873],
    ],
    courierLocation: [28.35, 77.05],
    timeline: [
      {
        title: "Shipment booked",
        location: "Delhi",
        time: "Today · 10:20 AM",
        completed: true,
      },
      {
        title: "Preparing shipment",
        location: "Delhi Distribution Center",
        time: "Today · 11:05 AM",
        completed: true,
        current: true,
      },
      {
        title: "Departed from origin",
        location: "Delhi, India",
        time: "Sep 17 · 08:00 AM",
        completed: false,
      },
      {
        title: "Out for delivery",
        location: "Jaipur Delivery Hub",
        time: "Sep 18 · 09:00 AM",
        completed: false,
      },
      {
        title: "Delivered",
        location: "Jaipur, Rajasthan",
        time: "Sep 18 · 11:00 AM",
        completed: false,
      },
    ],
  },

  "SD-48240": {
    trackingNumber: "SD-48240",
    status: "In Transit",
    progress: 54,
    eta: "Sep 18, 6:30 PM",
    origin: "Kochi",
    destination: "Chennai",
    distanceRemaining: "392 km",
    lastUpdated: "21 minutes ago",
    courier: {
      name: "Aditya Kumar",
      vehicle: "SwiftVan · KL 07 MN 3156",
    },
    routeCoordinates: [
      [9.9312, 76.2673],
      [10.5276, 76.2144],
      [11.0168, 76.9558],
      [13.0827, 80.2707],
    ],
    courierLocation: [11.2, 77.3],
    timeline: [
      {
        title: "Shipment picked up",
        location: "Kochi Distribution Center",
        time: "Sep 16 · 06:45 AM",
        completed: true,
      },
      {
        title: "Departed from origin",
        location: "Kochi, Kerala",
        time: "Sep 16 · 08:10 AM",
        completed: true,
      },
      {
        title: "In transit",
        location: "Coimbatore Highway",
        time: "Today · 01:25 PM",
        completed: true,
        current: true,
      },
      {
        title: "Out for delivery",
        location: "Chennai Delivery Hub",
        time: "Sep 18 · 03:00 PM",
        completed: false,
      },
      {
        title: "Delivered",
        location: "Chennai, Tamil Nadu",
        time: "Sep 18 · 06:30 PM",
        completed: false,
      },
    ],
  },
}

const defaultCoordinates: [number, number][] = [
  [20.5937, 78.9629],
  [19.076, 72.8777],
  [17.385, 78.4867],
]

export function getTrackingData(
  shipment: Shipment,
): TrackingData {
  const existing = trackingData[shipment.trackingNumber]

  if (existing) {
    return existing
  }

  return {
    trackingNumber: shipment.trackingNumber,
    status: shipment.status,
    progress: shipment.progress,
    eta: shipment.eta,
    origin: shipment.origin,
    destination: shipment.destination,
    distanceRemaining: "Calculating...",
    lastUpdated: shipment.updated,
    courier: {
      name: "SwiftDispatch Courier",
      vehicle: "SwiftVan · Pending assignment",
    },
    routeCoordinates: defaultCoordinates,
    courierLocation: defaultCoordinates[1],
    timeline: [
      {
        title: "Shipment booked",
        location: shipment.origin,
        time: shipment.updated,
        completed: true,
      },
      {
        title: "Preparing shipment",
        location: shipment.origin,
        time: "In progress",
        completed: true,
        current: true,
      },
      {
        title: "Departed from origin",
        location: shipment.origin,
        time: "Pending",
        completed: false,
      },
      {
        title: "Out for delivery",
        location: shipment.destination,
        time: shipment.eta,
        completed: false,
      },
      {
        title: "Delivered",
        location: shipment.destination,
        time: shipment.eta,
        completed: false,
      },
    ],
  }
}

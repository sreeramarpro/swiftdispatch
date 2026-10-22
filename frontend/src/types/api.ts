export type UserRole = "CUSTOMER" | "ADMIN" | "COURIER"

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
}

export interface AuthResponse {
  token: string
  user: User
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export type ShipmentStatus =
  | "Processing"
  | "In Transit"
  | "Out for Delivery"
  | "Delivered"
  | "Cancelled"

export interface FareBreakdown {
  baseFare: number
  distanceKm: number
  perKmRate: number
  distanceFare: number
  weightKg: number
  weightRatePerKg: number
  weightSurcharge: number
  speed: string
  speedMultiplier: number
  subtotal: number
  minimumFare: number
  totalFare: number
}

export interface PricingQuoteRequest {
  pickupAddress: string
  deliveryAddress: string
  weight: number
  speed?: string
}

export interface PricingQuoteResponse {
  routeDistanceKm: number
  finalPrice: number
  pricingVersion: string
  fareBreakdown: FareBreakdown
  pickupLatitude?: number | null
  pickupLongitude?: number | null
  deliveryLatitude?: number | null
  deliveryLongitude?: number | null
  currency: string
}

export interface CreateShipmentRequest {
  senderName?: string
  senderAddress: string
  recipientName?: string
  recipientAddress: string
  weight: number
  speed?: string
  pickupDate?: string
}

export interface ShipmentResponse {
  id: number
  trackingNumber: string
  senderName?: string
  senderAddress: string
  recipientName?: string
  recipientAddress: string
  weight: number
  status: ShipmentStatus
  speed: string
  pickupDate?: string
  eta?: string
  progress: number
  routeDistanceKm?: number | null
  finalPrice?: number | null
  pricingVersion?: string | null
  fareBreakdown?: string | null
  pickupLatitude?: number | null
  pickupLongitude?: number | null
  deliveryLatitude?: number | null
  deliveryLongitude?: number | null
  assignedCourierId?: number | null
  assignedCourierName?: string | null
  assignedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface AssignCourierRequest {
  courierId?: number | null
  courierName?: string | null
}

export interface UpdateShipmentStatusRequest {
  status: ShipmentStatus
}

export interface TrackingEventResponse {
  id: number
  trackingNumber?: string
  status: string
  location: string
  latitude?: number | null
  longitude?: number | null
  timestamp: string
}

export interface PublicTrackingResponse {
  trackingNumber: string
  status: ShipmentStatus
  currentLocation?: string
  location?: string
  latitude?: number | null
  longitude?: number | null
  lastUpdated?: string
  eta?: string
  events: TrackingEventResponse[]
}

export interface UpdateTrackingRequest {
  trackingNumber: string
  status: ShipmentStatus
  location: string
}

export type NotificationType = "info" | "success" | "warning" | "error" | "delivery" | "tracking" | "system" | "alert"

export interface NotificationResponse {
  id: number
  title: string
  message: string
  type: NotificationType
  read: boolean
  createdAt: string
}

export interface CreateNotificationRequest {
  title: string
  message: string
  type?: string
}

export interface MarkReadResponse {
  updatedCount: number
  message: string
}

export interface ApiError {
  timestamp?: string
  status: number
  error: string
  message: string
  path?: string
}

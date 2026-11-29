// ─── Auth ───────────────────────────────────────────────────────────────────

export type UserRole = "ADMIN" | "AGENT" | "USER" | "CUSTOMER"

export interface User {
  id: number
  name: string
  email: string
  phone?: string
  role: UserRole
  emailVerified?: boolean
}

export interface AuthResponse {
  token: string
  message?: string
  user?: User
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
  phone?: string
  role?: UserRole
}

export interface VerifyEmailRequest {
  token: string
}

export interface ResendVerificationRequest {
  email: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface GenericMessageResponse {
  message: string
  success: boolean
}

export interface VerifyEmailResponse extends GenericMessageResponse {
  token?: string
  user?: User
}

// ─── Shipments ───────────────────────────────────────────────────────────────

export type ShipmentStatus =
  | "BOOKED"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "Processing"
  | "In Transit"
  | "Out for Delivery"
  | "Delivered"
  | "Cancelled"

export interface CreateShipmentRequest {
  senderName: string
  senderPhone?: string
  sourceCity?: string
  pickupAddress: string
  receiverName: string
  receiverPhone?: string
  destinationCity?: string
  deliveryAddress: string
  packageDescription?: string
  weight: number
  price?: number
  distanceKm?: number
  status?: string
}

export interface ShipmentResponse {
  id: number
  trackingNumber: string
  senderName: string
  senderPhone?: string
  sourceCity?: string
  pickupAddress: string
  receiverName: string
  receiverPhone?: string
  destinationCity?: string
  deliveryAddress: string
  packageDescription?: string
  weight: number
  status: string
  distanceKm?: number | null
  price?: number | null
  assignedAgentEmail?: string | null
  assignedAgentName?: string | null
  assignedAgentId?: number | null
  createdAt: string
  // Compatibility aliases
  senderAddress?: string
  recipientAddress?: string
  recipientName?: string
  speed?: string
  finalPrice?: number | null
  routeDistanceKm?: number | null
  eta?: string
  progress?: number
  assignedCourierId?: number | null
  assignedCourierName?: string | null
}

export interface QuoteResponse {
  sourceCity: string
  destinationCity: string
  distanceKm: number
  price: number
  weightKg: number
}

// ─── Tracking ────────────────────────────────────────────────────────────────

export interface TrackingEventResponse {
  id: number
  trackingNumber?: string
  status: string
  location: string
  timestamp: string
  latitude?: number | null
  longitude?: number | null
}

export interface UpdateTrackingRequest {
  trackingNumber: string
  status: string
  location: string
  latitude?: number | null
  longitude?: number | null
}

// ─── Notifications ───────────────────────────────────────────────────────────

export type NotificationType = "info" | "success" | "warning" | "error" | "delivery" | "tracking" | "system" | "alert"

export interface NotificationResponse {
  id: number
  userId?: number
  title?: string
  message: string
  trackingNumber?: string
  type?: NotificationType | string
  readStatus?: boolean
  read?: boolean
  createdAt: string
}

export interface CreateNotificationRequest {
  userId?: number
  message: string
  trackingNumber?: string
  title?: string
  type?: string
}

// ─── POD (Proof of Delivery) ─────────────────────────────────────────────────

export interface PodResponse {
  id: number
  trackingNumber: string
  receiverName: string
  receiverPhone: string
  otpVerified: boolean
  deliveryNotes?: string
  deliveredAt?: string
}

export interface CreatePodRequest {
  trackingNumber: string
  receiverName: string
  receiverPhone: string
  otpVerified?: boolean
  deliveryNotes?: string
  deliveredAt?: string
}

export interface SendOtpRequest {
  trackingNumber: string
  phone?: string
  receiverName?: string
}

export interface SendOtpResponse {
  success: boolean
  trackingNumber: string
  phone?: string
  receiverName?: string
  otpCode: string
  expiresInSeconds: number
  message: string
}

export interface VerifyOtpRequest {
  trackingNumber: string
  otpCode: string
}

export interface VerifyOtpResponse {
  verified: boolean
  trackingNumber?: string
  message: string
}

// ─── Generic ─────────────────────────────────────────────────────────────────

export interface ApiError {
  timestamp?: string
  status: number
  error: string
  message: string
  path?: string
}

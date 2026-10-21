export type NotificationType =
  | "delivery"
  | "tracking"
  | "system"
  | "alert"

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  time: string
  read: boolean
  trackingNumber?: string
}

export const notifications: Notification[] = [
  {
    id: "1",
    type: "tracking",
    title: "Shipment is moving",
    message: "SD-48291 is currently in transit through Telangana.",
    time: "8 min ago",
    read: false,
    trackingNumber: "SD-48291",
  },
  {
    id: "2",
    type: "delivery",
    title: "Delivery completed",
    message: "SD-48276 was successfully delivered in Bengaluru.",
    time: "Yesterday",
    read: false,
    trackingNumber: "SD-48276",
  },
  {
    id: "3",
    type: "alert",
    title: "Delivery approaching",
    message: "SD-48263 is out for delivery and arriving today.",
    time: "12 min ago",
    read: false,
    trackingNumber: "SD-48263",
  },
  {
    id: "4",
    type: "system",
    title: "Shipment booking confirmed",
    message: "Your new shipment has been successfully registered.",
    time: "2 hours ago",
    read: true,
  },
  {
    id: "5",
    type: "tracking",
    title: "Courier location updated",
    message: "The courier for SD-48240 has reported a new location.",
    time: "3 hours ago",
    read: true,
    trackingNumber: "SD-48240",
  },
  {
    id: "6",
    type: "system",
    title: "Account security",
    message: "Your account security settings were recently updated.",
    time: "Yesterday",
    read: true,
  },
]

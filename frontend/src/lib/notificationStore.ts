import { notifications as initialNotifications, type Notification } from "../data/notifications"

let notificationStore: Notification[] = [...initialNotifications]

export function getNotifications() {
  return notificationStore
}

export function addNotification(notification: Notification) {
  notificationStore = [notification, ...notificationStore]
  return notification
}

export function markNotificationAsRead(id: string) {
  notificationStore = notificationStore.map((notification) =>
    notification.id === id
      ? { ...notification, read: true }
      : notification,
  )
}

export function markAllNotificationsAsRead() {
  notificationStore = notificationStore.map((notification) => ({
    ...notification,
    read: true,
  }))
}

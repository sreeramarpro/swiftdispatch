import { apiClient } from "./apiClient"
import type {
  CreateNotificationRequest,
  NotificationResponse,
} from "../types/api"

export const notificationApi = {
  /** Get notifications for a specific user by their id */
  getByUser(userId: number): Promise<NotificationResponse[]> {
    return apiClient.get<NotificationResponse[]>(`/notifications/user/${userId}`)
  },

  /** Get all notifications (admin / layout use — falls back gracefully) */
  getAll(): Promise<NotificationResponse[]> {
    return apiClient.get<NotificationResponse[]>("/notifications")
  },

  create(request: CreateNotificationRequest): Promise<NotificationResponse> {
    return apiClient.post<NotificationResponse>("/notifications", request)
  },
}

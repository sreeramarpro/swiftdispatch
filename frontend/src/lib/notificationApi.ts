import { apiClient } from "./apiClient"
import type {
  CreateNotificationRequest,
  MarkReadResponse,
  NotificationResponse,
} from "../types/api"

export const notificationApi = {
  getAll(): Promise<NotificationResponse[]> {
    return apiClient.get<NotificationResponse[]>("/notifications")
  },

  markAsRead(id: number): Promise<MarkReadResponse> {
    return apiClient.patch<MarkReadResponse>(`/notifications/${id}/read`)
  },

  markAllAsRead(): Promise<MarkReadResponse> {
    return apiClient.patch<MarkReadResponse>("/notifications/read-all")
  },

  create(request: CreateNotificationRequest): Promise<NotificationResponse> {
    return apiClient.post<NotificationResponse>("/notifications", request)
  },
}

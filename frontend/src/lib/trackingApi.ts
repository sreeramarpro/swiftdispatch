import { apiClient } from "./apiClient"
import type {
  TrackingEventResponse,
  UpdateTrackingRequest,
} from "../types/api"

export const trackingApi = {
  /** Get all tracking events for a tracking number (returns array) */
  getEvents(trackingNumber: string): Promise<TrackingEventResponse[]> {
    return apiClient.get<TrackingEventResponse[]>(
      `/tracking/${encodeURIComponent(trackingNumber)}`,
    )
  },

  /** Post a new tracking update event */
  updateTracking(request: UpdateTrackingRequest): Promise<TrackingEventResponse> {
    return apiClient.post<TrackingEventResponse>("/tracking/update", request)
  },
}

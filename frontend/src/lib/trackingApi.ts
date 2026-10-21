import { apiClient } from "./apiClient"
import type {
  PublicTrackingResponse,
  TrackingEventResponse,
  UpdateTrackingRequest,
} from "../types/api"

export const trackingApi = {
  getPublicTracking(trackingNumber: string): Promise<PublicTrackingResponse> {
    return apiClient.get<PublicTrackingResponse>(
      `/tracking/${encodeURIComponent(trackingNumber)}`,
    )
  },

  updateTracking(
    request: UpdateTrackingRequest,
  ): Promise<TrackingEventResponse> {
    return apiClient.post<TrackingEventResponse>("/tracking/update", request)
  },
}

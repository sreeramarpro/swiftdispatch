import { apiClient } from "./apiClient"
import type {
  CreateShipmentRequest,
  QuoteResponse,
  ShipmentResponse,
} from "../types/api"

export const shipmentApi = {
  getAll(): Promise<ShipmentResponse[]> {
    return apiClient.get<ShipmentResponse[]>("/shipments")
  },

  getByTrackingNumber(trackingNumber: string): Promise<ShipmentResponse> {
    return apiClient.get<ShipmentResponse>(
      `/shipments/${encodeURIComponent(trackingNumber)}`,
    )
  },

  create(request: CreateShipmentRequest): Promise<ShipmentResponse> {
    return apiClient.post<ShipmentResponse>("/shipments", request)
  },

  update(trackingNumber: string, data: Partial<CreateShipmentRequest>): Promise<ShipmentResponse> {
    return apiClient.put<ShipmentResponse>(
      `/shipments/${encodeURIComponent(trackingNumber)}`,
      data,
    )
  },

  delete(trackingNumber: string): Promise<void> {
    return apiClient.delete<void>(`/shipments/${encodeURIComponent(trackingNumber)}`)
  },

  getQuote(source: string, destination: string, weight = 1.0): Promise<QuoteResponse> {
    return apiClient.get<QuoteResponse>(
      `/shipments/quote?source=${encodeURIComponent(source)}&destination=${encodeURIComponent(destination)}&weight=${weight}`,
    )
  },

  getByAgent(agentEmail: string): Promise<ShipmentResponse[]> {
    return apiClient.get<ShipmentResponse[]>(
      `/shipments/agent/${encodeURIComponent(agentEmail)}`,
    )
  },

  assignAgent(
    trackingNumber: string,
    agentEmail: string,
    agentName?: string,
    agentId?: number,
  ): Promise<ShipmentResponse> {
    return apiClient.put<ShipmentResponse>(
      `/shipments/${encodeURIComponent(trackingNumber)}/assign`,
      { agentEmail, agentName, agentId },
    )
  },

  // Backward compatibility alias for Admin page
  assignCourier(
    id: number,
    courierId: number | null,
    courierName?: string | null,
  ): Promise<ShipmentResponse> {
    return apiClient.get<ShipmentResponse>(`/shipments/${id}`).then((s) => {
      if (courierName && s.trackingNumber) {
        return shipmentApi.assignAgent(s.trackingNumber, `${courierName.toLowerCase().replace(/\s+/g, "")}@swiftdispatch.com`, courierName, courierId || undefined)
      }
      return { ...s, assignedCourierId: courierId, assignedCourierName: courierName || null }
    })
  },
}

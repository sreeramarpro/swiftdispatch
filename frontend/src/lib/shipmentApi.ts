import { apiClient } from "./apiClient"
import type {
  CreateShipmentRequest,
  PricingQuoteRequest,
  PricingQuoteResponse,
  ShipmentResponse,
  ShipmentStatus,
} from "../types/api"

export const shipmentApi = {
  getQuote(request: PricingQuoteRequest): Promise<PricingQuoteResponse> {
    return apiClient.post<PricingQuoteResponse>("/shipments/quote", request)
  },

  getAll(): Promise<ShipmentResponse[]> {
    return apiClient.get<ShipmentResponse[]>("/shipments")
  },

  getById(id: number): Promise<ShipmentResponse> {
    return apiClient.get<ShipmentResponse>(`/shipments/${id}`)
  },

  getByTrackingNumber(trackingNumber: string): Promise<ShipmentResponse> {
    return apiClient.get<ShipmentResponse>(
      `/shipments/by-tracking/${encodeURIComponent(trackingNumber)}`,
    )
  },

  create(request: CreateShipmentRequest): Promise<ShipmentResponse> {
    return apiClient.post<ShipmentResponse>("/shipments", request)
  },

  updateStatus(
    id: number,
    status: ShipmentStatus,
  ): Promise<ShipmentResponse> {
    return apiClient.patch<ShipmentResponse>(`/shipments/${id}/status`, {
      status,
    })
  },

  assignCourier(
    id: number,
    courierId: number | null,
    courierName?: string | null,
  ): Promise<ShipmentResponse> {
    return apiClient.patch<ShipmentResponse>(`/shipments/${id}/assign`, {
      courierId,
      courierName,
    })
  },

  assignCourierByTrackingNumber(
    trackingNumber: string,
    courierId: number | null,
    courierName?: string | null,
  ): Promise<ShipmentResponse> {
    return apiClient.patch<ShipmentResponse>(
      `/shipments/by-tracking/${encodeURIComponent(trackingNumber)}/assign`,
      {
        courierId,
        courierName,
      },
    )
  },
}

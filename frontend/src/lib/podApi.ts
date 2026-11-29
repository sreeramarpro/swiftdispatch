import { apiClient } from "./apiClient"
import type {
  PodResponse,
  CreatePodRequest,
  SendOtpRequest,
  SendOtpResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from "../types/api"

export const podApi = {
  /** Get all POD records */
  getAll(): Promise<PodResponse[]> {
    return apiClient.get<PodResponse[]>("/pod")
  },

  /** Get POD by tracking number */
  getByTrackingNumber(trackingNumber: string): Promise<PodResponse> {
    return apiClient.get<PodResponse>(`/pod/${encodeURIComponent(trackingNumber)}`)
  },

  /** Get POD by internal id */
  getById(id: number): Promise<PodResponse> {
    return apiClient.get<PodResponse>(`/pod/id/${id}`)
  },

  /** Create a new POD record */
  create(request: CreatePodRequest): Promise<PodResponse> {
    return apiClient.post<PodResponse>("/pod", request)
  },

  /** Send 6-digit doorstep delivery OTP to receiver */
  sendOtp(request: SendOtpRequest): Promise<SendOtpResponse> {
    return apiClient.post<SendOtpResponse>("/pod/otp/send", request)
  },

  /** Get active delivery OTP for tracking page / receiver */
  getOtp(trackingNumber: string): Promise<{
    active: boolean
    trackingNumber: string
    otpCode?: string
    phone?: string
    receiverName?: string
    expiresInSeconds?: number
    message?: string
  }> {
    return apiClient.get(`/pod/otp/${encodeURIComponent(trackingNumber)}`)
  },

  /** Verify receiver's 6-digit OTP */
  verifyOtp(request: VerifyOtpRequest): Promise<VerifyOtpResponse> {
    return apiClient.post<VerifyOtpResponse>("/pod/otp/verify", request)
  },
}

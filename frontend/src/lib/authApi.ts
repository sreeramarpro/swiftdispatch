import { apiClient } from "./apiClient"
import type { AuthResponse, LoginRequest, RegisterRequest } from "../types/api"

export const authApi = {
  login(request: LoginRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>("/auth/login", request, { skipAuth: true })
  },

  register(request: RegisterRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>("/auth/register", request, { skipAuth: true })
  },
}

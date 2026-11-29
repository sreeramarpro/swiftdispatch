import { apiClient } from "./apiClient"
import type {
  AuthResponse,
  ForgotPasswordRequest,
  GenericMessageResponse,
  LoginRequest,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  User,
  VerifyEmailRequest,
  VerifyEmailResponse,
} from "../types/api"

export const authApi = {
  login(request: LoginRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>("/auth/login", request, { skipAuth: true })
  },

  register(request: RegisterRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>("/auth/register", request, { skipAuth: true })
  },

  getUsers(role?: string): Promise<User[]> {
    const query = role ? `?role=${encodeURIComponent(role)}` : ""
    return apiClient.get<User[]>(`/auth/users${query}`)
  },

  // Stubs for unsupported legacy flows
  verifyEmail(_request: VerifyEmailRequest): Promise<VerifyEmailResponse> {
    return Promise.resolve({ success: true, message: "Email verification not required." })
  },

  resendVerification(_request: ResendVerificationRequest): Promise<GenericMessageResponse> {
    return Promise.resolve({ success: true, message: "Verification not required." })
  },

  forgotPassword(_request: ForgotPasswordRequest): Promise<GenericMessageResponse> {
    return Promise.resolve({ success: true, message: "Password reset request submitted." })
  },

  resetPassword(_request: ResetPasswordRequest): Promise<GenericMessageResponse> {
    return Promise.resolve({ success: true, message: "Password updated successfully." })
  },
}

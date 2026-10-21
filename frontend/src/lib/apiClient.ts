import type { ApiError } from "../types/api"

const DEFAULT_BASE_URL = "http://localhost:8080/api"
const DEFAULT_TIMEOUT_MS = 15000

export class ApiClientError extends Error {
  status: number
  error: string
  details?: unknown

  constructor(status: number, error: string, message: string, details?: unknown) {
    super(message)
    this.name = "ApiClientError"
    this.status = status
    this.error = error
    this.details = details
  }
}

export interface RequestOptions extends RequestInit {
  timeoutMs?: number
  skipAuth?: boolean
}

let onUnauthorizedCallback: (() => void) | null = null

export function setOnUnauthorizedCallback(cb: (() => void) | null) {
  onUnauthorizedCallback = cb
}

export function getBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL
  if (typeof envUrl === "string" && envUrl.trim() !== "") {
    return envUrl.trim().replace(/\/+$/, "")
  }
  return DEFAULT_BASE_URL
}

export function getStoredToken(): string | null {
  try {
    return (
      localStorage.getItem("swiftdispatch_auth_token") ||
      localStorage.getItem("fleetflow_auth_token") ||
      localStorage.getItem("token")
    )
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem("swiftdispatch_auth_token", token)
    } else {
      localStorage.removeItem("swiftdispatch_auth_token")
      localStorage.removeItem("fleetflow_auth_token")
      localStorage.removeItem("token")
    }
  } catch {
    // Storage access may be restricted in private browsing mode
  }
}

export async function request<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const baseUrl = getBaseUrl()
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`
  const url = `${baseUrl}${cleanEndpoint}`

  const headers = new Headers(options.headers || {})

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json")
  }

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  if (!options.skipAuth) {
    const token = getStoredToken()
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`)
    }
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T
    }

    const contentType = response.headers.get("content-type") || ""
    const isJson = contentType.includes("application/json")

    let responseData: any = null
    if (isJson) {
      try {
        responseData = await response.json()
      } catch {
        responseData = null
      }
    } else {
      responseData = await response.text()
    }

    if (!response.ok) {
      const status = response.status
      let errorTitle = response.statusText || "Request failed"
      let errorMessage = `HTTP error ${status}`

      if (responseData && typeof responseData === "object") {
        const apiError = responseData as ApiError
        if (apiError.message) {
          errorMessage = apiError.message
        }
        if (apiError.error) {
          errorTitle = apiError.error
        }
      } else if (typeof responseData === "string" && responseData.trim()) {
        errorMessage = responseData
      }

      // 401 Unauthorized handling
      if (status === 401 && !options.skipAuth) {
        if (onUnauthorizedCallback) {
          onUnauthorizedCallback()
        }
      }

      throw new ApiClientError(status, errorTitle, errorMessage, responseData)
    }

    return responseData as T
  } catch (err: any) {
    clearTimeout(timeoutId)

    if (err instanceof ApiClientError) {
      throw err
    }

    if (err.name === "AbortError") {
      throw new ApiClientError(
        408,
        "Request Timeout",
        `Request to ${cleanEndpoint} timed out after ${timeoutMs}ms`,
      )
    }

    throw new ApiClientError(
      0,
      "Network Error",
      err.message || "Failed to connect to the backend server. Please verify the gateway is running.",
    )
  }
}

export const apiClient = {
  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: "GET" })
  },

  post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  },

  put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  },

  patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  },

  delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: "DELETE" })
  },
}

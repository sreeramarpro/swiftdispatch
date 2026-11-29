import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { authApi } from "../lib/authApi"
import {
  getStoredToken,
  setOnUnauthorizedCallback,
  setStoredToken,
} from "../lib/apiClient"
import type { LoginRequest, RegisterRequest, User, UserRole } from "../types/api"

const USER_STORAGE_KEY = "swiftdispatch_user"
const LEGACY_USER_STORAGE_KEY = "fleetflow_user"

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".")
    if (parts.length !== 3) return null
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const json = atob(payload)
    return JSON.parse(json)
  } catch {
    return null
  }
}

function userFromToken(token: string): User | null {
  const payload = decodeJwtPayload(token)
  if (!payload) return null
  const sub = (payload.sub as string) || (payload.email as string) || ""
  let role = ((payload.role as string) || "USER").toUpperCase()
  if (role === "CUSTOMER") role = "USER"
  return {
    id: (payload.id as number) || 0,
    name: (payload.name as string) || sub.split("@")[0] || "User",
    email: sub,
    phone: (payload.phone as string) || undefined,
    role: role as UserRole,
  }
}

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginRequest) => Promise<User>
  register: (data: RegisterRequest) => Promise<User>
  logout: () => void
  markEmailVerified: () => void
  setSession: (token: string, user: User) => void
  refreshUser: () => Promise<User | null>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const logout = useCallback(() => {
    setStoredToken(null)
    try {
      localStorage.removeItem(USER_STORAGE_KEY)
      localStorage.removeItem(LEGACY_USER_STORAGE_KEY)
    } catch {
      // Storage restricted
    }
    setToken(null)
    setUser(null)
  }, [])

  const setSession = useCallback((newToken: string, newUser: User) => {
    setStoredToken(newToken)
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser))
    } catch {
      // Storage restricted
    }
    setToken(newToken)
    setUser(newUser)
  }, [])

  useEffect(() => {
    let isMounted = true
    try {
      const storedToken = getStoredToken()
      const storedUserJson =
        localStorage.getItem(USER_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_USER_STORAGE_KEY)

      if (storedToken) {
        let parsedUser: User | null = null
        if (storedUserJson) {
          try {
            parsedUser = JSON.parse(storedUserJson) as User
          } catch {
            parsedUser = null
          }
        }
        if (!parsedUser || !parsedUser.role) {
          parsedUser = userFromToken(storedToken)
        }
        if (isMounted && parsedUser) {
          setToken(storedToken)
          setUser(parsedUser)
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      if (isMounted) setIsLoading(false)
    }
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    setOnUnauthorizedCallback(() => {
      logout()
    })
    return () => {
      setOnUnauthorizedCallback(null)
    }
  }, [logout])

  const login = useCallback(async (credentials: LoginRequest): Promise<User> => {
    const response = await authApi.login(credentials)
    const derivedUser = userFromToken(response.token) || response.user
    if (!derivedUser) throw new Error("Could not parse user from login response.")
    setSession(response.token, derivedUser)
    return derivedUser
  }, [setSession])

  const register = useCallback(async (data: RegisterRequest): Promise<User> => {
    await authApi.register(data)
    return login({ email: data.email, password: data.password })
  }, [login])

  const markEmailVerified = useCallback(() => {}, [])

  const refreshUser = useCallback(async (): Promise<User | null> => {
    return user
  }, [user])

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!token && !!user,
      isLoading,
      login,
      register,
      logout,
      markEmailVerified,
      setSession,
      refreshUser,
    }),
    [user, token, isLoading, login, register, logout, markEmailVerified, setSession, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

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
import type { LoginRequest, RegisterRequest, User } from "../types/api"

const USER_STORAGE_KEY = "swiftdispatch_user"
const LEGACY_USER_STORAGE_KEY = "fleetflow_user"

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginRequest) => Promise<User>
  register: (data: RegisterRequest) => Promise<User>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Load session from storage on init
  useEffect(() => {
    try {
      const storedToken = getStoredToken()
      const storedUserJson =
        localStorage.getItem(USER_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_USER_STORAGE_KEY)

      if (storedToken && storedUserJson) {
        const parsedUser = JSON.parse(storedUserJson) as User
        setToken(storedToken)
        setUser(parsedUser)
      } else {
        setStoredToken(null)
        localStorage.removeItem(USER_STORAGE_KEY)
        localStorage.removeItem(LEGACY_USER_STORAGE_KEY)
      }
    } catch {
      setStoredToken(null)
      localStorage.removeItem(USER_STORAGE_KEY)
      localStorage.removeItem(LEGACY_USER_STORAGE_KEY)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    setStoredToken(null)
    try {
      localStorage.removeItem(USER_STORAGE_KEY)
      localStorage.removeItem(LEGACY_USER_STORAGE_KEY)
    } catch {
      // Storage access may be restricted
    }
    setToken(null)
    setUser(null)
  }, [])

  // Listen to 401 Unauthorized events from apiClient
  useEffect(() => {
    setOnUnauthorizedCallback(() => {
      logout()
    })
    return () => {
      setOnUnauthorizedCallback(null)
    }
  }, [logout])

  const login = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const response = await authApi.login(credentials)
      setStoredToken(response.token)
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.user))
      } catch {
        // Storage access may be restricted
      }
      setToken(response.token)
      setUser(response.user)
      return response.user
    },
    [],
  )

  const register = useCallback(
    async (data: RegisterRequest): Promise<User> => {
      const response = await authApi.register(data)
      if (response && response.token && response.user) {
        setStoredToken(response.token)
        try {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.user))
        } catch {
          // Storage access may be restricted
        }
        setToken(response.token)
        setUser(response.user)
        return response.user
      }
      return login({ email: data.email, password: data.password })
    },
    [login],
  )

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!token && !!user,
      isLoading,
      login,
      register,
      logout,
    }),
    [user, token, isLoading, login, register, logout],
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

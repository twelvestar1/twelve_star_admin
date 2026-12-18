import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { LoadingBlock } from '../components/ui/Spinner'
import { APP_CONFIG } from '../config/app'
import { ApiError, api } from './api'
import { hasPermission } from './permissions'
import { queryClient } from './queryClient'
import { isStaffRole, roleHome, type UserRole } from './roles'
import {
  clearAuthTokens,
  getRefreshToken,
  hasStoredAuthTokens,
} from './sessionToken'

export type AuthUser = {
  id: string
  username: string
  email: string
  role: UserRole
  status?: string
  isEmailVerified?: boolean
  isTwoFaEnabled?: boolean
  permissions?: string[]
}

export type OtpChallenge = {
  requiresOtp: true
  challengeId: string
  emailHint: string
  message: string
}

type LoginResult = AuthUser | OtpChallenge

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  can: (permission: string | string[]) => boolean
  login: (body: {
    usernameOrEmail: string
    password: string
  }) => Promise<LoginResult>
  verifyOtp: (body: {
    challengeId: string
    code: string
  }) => Promise<AuthUser>
  resendOtp: (challengeId: string) => Promise<OtpChallenge>
  logout: () => Promise<void>
}

type UserEnvelope = { user: AuthUser }

function isOtpChallenge(data: unknown): data is OtpChallenge {
  return (
    !!data &&
    typeof data === 'object' &&
    'requiresOtp' in data &&
    (data as OtpChallenge).requiresOtp === true
  )
}

function unwrapUser(data: AuthUser | UserEnvelope): AuthUser {
  if (data && typeof data === 'object' && 'user' in data) {
    return data.user
  }
  return data as AuthUser
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!hasStoredAuthTokens()) {
      setUser(null)
      return
    }
    try {
      const me = await api<UserEnvelope>('/auth/me')
      const next = unwrapUser(me)
      if (!isStaffRole(next.role)) {
        setUser(null)
        return
      }
      setUser(next)
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      setLoading(true)
      await refresh()
      setLoading(false)
    })()
  }, [refresh])

  const login = useCallback(
    async (body: { usernameOrEmail: string; password: string }) => {
      const result = await api<UserEnvelope | OtpChallenge>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          emailOrUsername: body.usernameOrEmail,
          password: body.password,
          portal: 'admin',
        }),
      })
      if (isOtpChallenge(result)) return result
      const nextUser = unwrapUser(result)
      if (!isStaffRole(nextUser.role)) {
        const refreshToken = getRefreshToken()
        await api('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: refreshToken ?? undefined }),
        }).catch(() => undefined)
        clearAuthTokens()
        throw new ApiError(
          403,
          `Staff accounts only. Use the main ${APP_CONFIG.name} app instead.`,
        )
      }
      setUser(nextUser)
      return nextUser
    },
    [],
  )

  const verifyOtp = useCallback(
    async (body: { challengeId: string; code: string }) => {
      const result = await api<UserEnvelope>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const nextUser = unwrapUser(result)
      if (!isStaffRole(nextUser.role)) {
        const refreshToken = getRefreshToken()
        await api('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: refreshToken ?? undefined }),
        }).catch(() => undefined)
        clearAuthTokens()
        throw new ApiError(403, 'Staff accounts only.')
      }
      setUser(nextUser)
      return nextUser
    },
    [],
  )

  const resendOtp = useCallback(async (challengeId: string) => {
    return api<OtpChallenge>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeId }),
    })
  }, [])

  const logout = useCallback(async () => {
    try {
      const refreshToken = getRefreshToken()
      await api('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: refreshToken ?? undefined }),
      })
    } finally {
      clearAuthTokens()
      queryClient.clear()
      setUser(null)
    }
  }, [])

  const can = useCallback(
    (permission: string | string[]) =>
      hasPermission(user?.permissions, user?.role, permission),
    [user],
  )

  const value = useMemo(
    () => ({ user, loading, can, login, verifyOtp, resendOtp, logout }),
    [user, loading, can, login, verifyOtp, resendOtp, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingBlock label="Loading…" />
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  if (!isStaffRole(user.role)) {
    window.location.assign(APP_CONFIG.mainAppUrl)
    return <LoadingBlock label="Redirecting…" />
  }
  return children
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingBlock label="Loading…" />
  if (user) return <Navigate to={roleHome(user.role)} replace />
  return children
}

export function isOtpLoginResult(result: LoginResult): result is OtpChallenge {
  return isOtpChallenge(result)
}

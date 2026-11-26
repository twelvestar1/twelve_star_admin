const ACCESS_KEY = 'ss_admin_access_token'
const REFRESH_KEY = 'ss_admin_refresh_token'

export function getAccessToken(): string | null {
  try {
    return (
      window.localStorage.getItem(ACCESS_KEY) ??
      window.sessionStorage.getItem(ACCESS_KEY)
    )
  } catch {
    return null
  }
}

export function getRefreshToken(): string | null {
  try {
    return (
      window.localStorage.getItem(REFRESH_KEY) ??
      window.sessionStorage.getItem(REFRESH_KEY)
    )
  } catch {
    return null
  }
}

export function hasStoredAuthTokens(): boolean {
  return Boolean(getAccessToken() || getRefreshToken())
}

export function setAuthTokens(tokens: {
  accessToken?: string | null
  refreshToken?: string | null
}) {
  try {
    if (tokens.accessToken) {
      window.localStorage.setItem(ACCESS_KEY, tokens.accessToken)
      window.sessionStorage.removeItem(ACCESS_KEY)
    } else if (tokens.accessToken === null) {
      window.localStorage.removeItem(ACCESS_KEY)
      window.sessionStorage.removeItem(ACCESS_KEY)
    }
    if (tokens.refreshToken) {
      window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
      window.sessionStorage.removeItem(REFRESH_KEY)
    } else if (tokens.refreshToken === null) {
      window.localStorage.removeItem(REFRESH_KEY)
      window.sessionStorage.removeItem(REFRESH_KEY)
    }
  } catch {
    // ignore quota / private mode
  }
}

export function clearAuthTokens() {
  setAuthTokens({ accessToken: null, refreshToken: null })
}

/** @deprecated use clearAuthTokens */
export function clearSessionToken() {
  clearAuthTokens()
}

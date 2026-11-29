const TOKEN_KEY = 'access_token'
const EXPIRES_KEY = 'access_token_expires_at'
const SESSION_MS = 24 * 60 * 60 * 1000

function decodeExp(token: string): number | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
}

export function saveSession(token: string) {
  const expiresAt = Math.min(decodeExp(token) ?? Infinity, Date.now() + SESSION_MS)
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(EXPIRES_KEY, String(expiresAt))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(EXPIRES_KEY)
}

export function getExpiresAt(): number | null {
  const v = localStorage.getItem(EXPIRES_KEY)
  return v ? Number(v) : null
}

// returns null (and clears storage) when missing or expired
export function getToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY)
  const expiresAt = getExpiresAt()
  if (!token || !expiresAt || Date.now() >= expiresAt) {
    clearSession()
    return null
  }
  return token
}

import { ref, computed } from 'vue'
import { login as loginApi, getProfile, type LoginInput, type Profile } from '@/api/partPriceApi'
import { saveSession, clearSession, getToken, getExpiresAt } from './authStorage'
import router from '@/router'

const token = ref<string | null>(getToken())
const profile = ref<Profile | null>(null)
let expiryTimer: ReturnType<typeof setTimeout> | undefined

function scheduleAutoLogout() {
  clearTimeout(expiryTimer)
  const expiresAt = getExpiresAt()
  if (!token.value || !expiresAt) return
  // setTimeout can't handle delays over ~24.8 days, but 24h is well under that
  expiryTimer = setTimeout(logout, Math.max(0, expiresAt - Date.now()))
}

export function logout() {
  clearTimeout(expiryTimer)
  clearSession()
  token.value = null
  profile.value = null
  void router.replace({ name: 'login' })
}

scheduleAutoLogout() // covers a page refresh while still logged in

export function useAuth() {
  async function login(credentials: LoginInput) {
    const { access_token } = await loginApi(credentials)
    saveSession(access_token)
    token.value = access_token
    scheduleAutoLogout()
    profile.value = await getProfile()
  }

  // call this on app start so the name shows after a refresh
  async function loadProfile() {
    if (!token.value || profile.value) return
    try {
      profile.value = await getProfile()
    } catch {
      /* the 401 interceptor handles invalid tokens */
    }
  }

  return {
    token,
    profile,
    isAuthenticated: computed(() => !!token.value),
    login,
    loadProfile,
    logout,
  }
}

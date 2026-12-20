import { clearSession, getToken } from '@/auth/authStorage'
import axios from 'axios'
import router from '@/router'

export const apiClient = axios.create({
  baseURL: import.meta.env.DEV
    ? 'http://localhost:3060/'
    : 'https://repair-guide-backend.vercel.app',
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const isUnauthorized = axios.isAxiosError(error) && error.response?.status === 401
    const isLogin = axios.isAxiosError(error) && error.config?.url?.includes('/auth/login')

    if (isUnauthorized && !isLogin) {
      clearSession()
      // Keep auth failures inside the SPA. A hard navigation re-runs startup
      // requests (including dashboard requests) and can look like a reload loop.
      if (router.currentRoute.value.name !== 'login') {
        void router.replace({ name: 'login' })
      }
    }

    return Promise.reject(error)
  },
)

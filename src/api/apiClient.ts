import { clearSession, getToken } from '@/auth/authStorage'
import axios from 'axios'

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
      window.location.replace('/login')
    }

    return Promise.reject(error)
  },
)

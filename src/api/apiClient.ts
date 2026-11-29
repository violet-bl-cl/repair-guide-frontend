import { clearSession, getToken } from '@/auth/authStorage'
import axios from 'axios'

export const apiClient = axios.create({
  baseURL: 'https://repair-guide-backend.vercel.app',
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

;(apiClient.interceptors.response.use((res) => res),
  (error: any) => {
    const isLogin = error.config?.url?.includes('/auth/login')
    if (error.response?.status === 401 && !isLogin) {
      clearSession()
      window.location.assign('/login')
    }
    return Promise.reject(error)
  })

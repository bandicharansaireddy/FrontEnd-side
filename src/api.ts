import axios from 'axios'

/** Shared API transport. Authenticated flows can opt into same-origin cookies. */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 4_000,
})

// Admin operations can wait for the hosted database pool to establish a connection.
api.interceptors.request.use(config => {
  if (config.url?.startsWith('/admin/')) config.timeout = Math.max(config.timeout ?? 0, 25_000)
  return config
})

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
    return error.response?.data?.message || error.response?.data?.error || fallback
  }
  return fallback
}

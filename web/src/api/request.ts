import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'

const instance = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

instance.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message

    if (status === 401) {
      localStorage.removeItem('token')
      window.dispatchEvent(new Event('auth:logout'))
      if (location.pathname !== '/login') {
        ElMessage.error('登录已过期，请重新登录')
        location.href = '/login'
      }
    } else if (status === 403) {
      ElMessage.error(message ?? '没有权限')
    } else if (status === 500) {
      const detail = error.response?.data?.error ?? ''
      ElMessage.error(`系统错误${detail ? `: ${detail}` : ''}`)
      console.error('[500]', error.response?.data)
    } else {
      ElMessage.error(message ?? '请求失败')
    }
    return Promise.reject(error)
  },
)

/**
 * 包装层：拦截器已把响应解包成 data，这里用泛型让 TS 返回值也推断为 data。
 * 用法：request.get<User[]>('/users')  →  Promise<User[]>
 */
export const request = {
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return instance.get(url, config) as unknown as Promise<T>
  },
  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return instance.post(url, data, config) as unknown as Promise<T>
  },
  put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return instance.put(url, data, config) as unknown as Promise<T>
  },
  delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return instance.delete(url, config) as unknown as Promise<T>
  },
}

export default request

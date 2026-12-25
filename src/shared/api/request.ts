/**
 * HTTP 请求工具 - 基于 luch-request（uni-app 生态标准请求库）
 * 提供兼容 axios 的 API，方便 api/modules/*.ts 使用
 */
import Request from 'luch-request'
import { API_BASE_URL } from '@/shared/utils/constants'

// API 基础地址统一用 constants 的 API_BASE_URL：
// App 端已内置"仅接受绝对非回环地址，否则兜底线上"逻辑，避免 dev 注入的
// 相对路径 /api 覆盖兜底导致 scheme 错误（request:fail Expected URL scheme 'http' or 'https'）
const http = new Request({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  header: { 'Content-Type': 'application/json' }
})

// 请求拦截器：注入 token
http.interceptors.request.use(
  (config) => {
    const token = uni.getStorageSync('token')
    if (token) {
      config.header = config.header || {}
      config.header.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器：统一错误处理
http.interceptors.response.use(
  (response) => {
    const { code, message, data } = response.data || {}
    if (code === 0 || code === 200 || code === undefined) {
      return data ?? response.data
    }
    // 业务错误不弹 toast（让调用方自行处理），仅 reject
    return Promise.reject(new Error(message || '请求失败'))
  },
  (error) => {
    // 401 只清除 token，不强制跳转登录页（登录是非必要的，仅自选股等功能需要）
    if (error.statusCode === 401) {
      uni.removeStorageSync('token')
      uni.removeStorageSync('user_info')
      uni.removeStorageSync('favorites')
      // 同步清 Pinia 内存登录态：只删 storage 会让 userStore 内存里仍是「已登录」，
      // 出现「界面显示已登录、后续请求不带 token 全部 401」的状态分裂。
      // 动态导入避免 request ↔ user store 的模块循环依赖；Pinia 未激活（如单测）时忽略。
      void import('@/shared/store/modules/user')
        .then(({ useUserStore }) => { useUserStore().clearSession() })
        .catch(() => { /* Pinia 未激活，忽略 */ })
    }
    // 兼容 App 端：请求成功但 statusCode 非 2xx 时，error.errMsg 可能是 'request:ok'
    // （uni.request 层面成功），但 luch-request 因状态码非 2xx 走错误回调
    // 此时 error 含 statusCode 和 data，提取有用的错误信息给调用方
    if (error.errMsg === 'request:ok' && error.statusCode) {
      const statusCode = error.statusCode
      const responseData = error.data
      const msg = typeof responseData === 'object' ? responseData?.message : responseData
      const normalizedError = new Error(`服务异常(${statusCode}): ${msg || '请稍后重试'}`) as Error & { statusCode?: number; data?: unknown }
      normalizedError.statusCode = statusCode
      // 挂上原始响应体，兼容调用方按 e.data.message 读取后端真实错误信息（如"该邮箱已绑定其他账户"）
      normalizedError.data = responseData
      return Promise.reject(normalizedError)
    }
    return Promise.reject(error)
  }
)

/**
 * 兼容 axios API 的请求实例
 * 支持泛型：request.get<T>(url, { params })
 */
const request = {
  get<T = any>(url: string, config: { params?: any; headers?: any; timeout?: number } = {}): Promise<T> {
    return http.get(url, { params: config.params, header: config.headers, timeout: config.timeout }) as unknown as Promise<T>
  },
  post<T = any>(url: string, data?: any, config: { headers?: any; timeout?: number } = {}): Promise<T> {
    return http.post(url, data, { header: config.headers, timeout: config.timeout }) as unknown as Promise<T>
  },
  put<T = any>(url: string, data?: any, config: { headers?: any } = {}): Promise<T> {
    return http.put(url, data, { header: config.headers }) as unknown as Promise<T>
  },
  delete<T = any>(url: string, config: { params?: any; data?: any; headers?: any } = {}): Promise<T> {
    // luch-request 的 delete(url, data, options) 是"三参数"签名：请求体(data)在第二参数，
    // 而非 axios 风格 delete(url, {data})。若把 {data} 塞进第二参数，整个 config 会被当成请求体，
    // 后端读到 body.symbols 为空 → 自选删除等 DELETE 请求失败。因此 data 单独放第二参数。
    return http.delete(url, config.data, { params: config.params, header: config.headers }) as unknown as Promise<T>
  }
}

export default request

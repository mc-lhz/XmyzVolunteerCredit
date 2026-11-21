/** 业务异常：携带 HTTP 状态码与人类可读消息 */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const badRequest = (msg = '参数错误', details?: unknown) =>
  new HttpError(400, msg, details)
export const unauthorized = (msg = '未登录或登录已过期') =>
  new HttpError(401, msg)
export const forbidden = (msg = '没有权限执行此操作') =>
  new HttpError(403, msg)
export const notFound = (msg = '资源不存在') => new HttpError(404, msg)
export const conflict = (msg = '资源冲突') => new HttpError(409, msg)

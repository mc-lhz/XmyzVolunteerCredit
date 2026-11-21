import { Context } from 'hono'
import { ZodError } from 'zod'
import { HttpError } from '../lib/errors'

/**
 * 全局错误处理（纯 RESTful）：
 * - HttpError → 对应状态码 + { message, errors? }
 * - ZodError → 400 + { message, errors: 字段级 }
 * - 其他 → 500 + { message, error, stack }（按约定全吐详情）
 */
export function errorHandler(err: Error, c: Context) {
  if (err instanceof HttpError) {
    const body: Record<string, unknown> = { message: err.message }
    if (err.details !== undefined) body.errors = err.details
    return c.json(body, err.status as 400)
  }

  if (err instanceof ZodError) {
    return c.json(
      {
        message: '参数校验失败',
        errors: err.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      },
      400,
    )
  }

  // 500：按约定吐出完整详情，便于排查
  console.error('[500]', err)
  return c.json(
    {
      message: 'Internal Server Error',
      error: err.message,
      stack: err.stack,
    },
    500,
  )
}

import { createMiddleware } from 'hono/factory'
import { forbidden } from '../lib/errors'
import type { AuthUser } from './auth'

/**
 * 权限码中间件工厂：requirePermission('member.manage')
 * 从 c.var.user.permissions（实时查库所得）判断，照搬 StudentVue 的 includes 逻辑。
 */
export function requirePermission(code: string) {
  return createMiddleware<{ Variables: { user: AuthUser } }>(async (c, next) => {
    const user = c.get('user')
    if (!user || !user.permissions.includes(code)) {
      throw forbidden(`没有 ${code} 权限`)
    }
    await next()
  })
}

import { createMiddleware } from 'hono/factory'
import { SignJWT, jwtVerify } from 'jose'
import { eq } from 'drizzle-orm'
import { getDb } from '../db/client'
import { users } from '../db/schema'
import { unauthorized } from '../lib/errors'

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'dev-only-secret-change-before-prod',
)
const EXPIRES = process.env.JWT_EXPIRES ?? '7d'

export type AuthUser = {
  id: number
  username: string
  realName: string
  permissions: string[]
}

/** 签发 JWT —— 只放 userId，权限每次从 users 表实时读取 */
export async function signToken(userId: number): Promise<string> {
  return new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRES)
    .sign(SECRET)
}

/** 从 Authorization: Bearer <token> 解析出用户，权限实时查库 */
export async function resolveUser(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET)
    const userId = Number(payload.sub)
    if (!Number.isInteger(userId)) return null

    const row = getDb()
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .get()
    if (!row || !row.status) return null

    return {
      id: row.id,
      username: row.username,
      realName: row.realName,
      permissions: row.permissions,
    }
  } catch {
    return null
  }
}

/** 要求登录的中间件：把解析出的用户挂到 c.var.user */
export const requireAuth = createMiddleware<{
  Variables: { user: AuthUser }
}>(async (c, next) => {
  const header = c.req.header('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) throw unauthorized()

  const user = await resolveUser(token)
  if (!user) throw unauthorized()

  c.set('user', user)
  await next()
})

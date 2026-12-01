import { Hono } from 'hono'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { users } from '../db/schema'
import { signToken, requireAuth } from '../middleware/auth'
import { getJwtExpires, getJwtSecret } from '../lib/env'
import { unauthorized } from '../lib/errors'
import { audit } from '../lib/audit'

const loginSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(1, '密码不能为空'),
})

export const authRoutes = new Hono()

/** POST /auth/login —— 公开 */
authRoutes.post('/login', async (c) => {
  const parsed = loginSchema.safeParse(await c.req.json())
  if (!parsed.success) {
    return c.json(
      {
        message: '参数校验失败',
        errors: parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      },
      400,
    )
  }

  const { username, password } = parsed.data
  const row = await getDb().select().from(users).where(eq(users.username, username)).get()
  if (!row || !row.status || !bcrypt.compareSync(password, row.passwordHash)) {
    throw unauthorized('用户名或密码错误')
  }

  const token = await signToken(getJwtSecret(c), row.id, getJwtExpires(c))
  await audit(row.id, 'auth.login', username)

  return c.json({
    token,
    user: {
      id: row.id,
      username: row.username,
      realName: row.realName,
      permissions: row.permissions,
    },
  })
})

/** GET /auth/me —— 需登录 */
authRoutes.get('/me', requireAuth, (c) => {
  const user = c.get('user')
  return c.json(user)
})

/** GET /auth/permissions —— 需登录，返回当前权限码数组 */
authRoutes.get('/permissions', requireAuth, (c) => {
  return c.json(c.get('user').permissions)
})

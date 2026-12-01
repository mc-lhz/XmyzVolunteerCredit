import { Hono } from 'hono'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { users, auditLogs, activities, attendance, creditRecords } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { notFound, conflict, badRequest } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'

const PERMISSION_CODES = Object.values(PERMISSIONS) as string[]

const createSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(6, '密码至少 6 位'),
  realName: z.string().min(1, '姓名不能为空'),
  permissions: z.array(z.string()).default([]),
})

const updateSchema = z.object({
  realName: z.string().min(1).optional(),
  status: z.boolean().optional(),
})

const permissionsSchema = z.object({
  permissions: z.array(z.string().refine((v) => PERMISSION_CODES.includes(v), '未知权限码')),
})

function publicUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    username: row.username,
    realName: row.realName,
    permissions: row.permissions,
    status: row.status,
    createdAt: row.createdAt,
  }
}

export const userRoutes = new Hono()

userRoutes.use('*', requireAuth)

/** GET /users */
userRoutes.get('/', requirePermission(PERMISSIONS.ADMIN_MANAGE), async (c) => {
  const list = (await getDb().select().from(users).all()).map(publicUser)
  return c.json(list)
})

/** POST /users */
userRoutes.post('/', requirePermission(PERMISSIONS.ADMIN_MANAGE), async (c) => {
  const parsed = createSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const { username, password, realName, permissions } = parsed.data
  const db = getDb()

  const exists = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).get()
  if (exists) throw conflict('用户名已存在')

  const invalid = permissions.filter((p) => !PERMISSION_CODES.includes(p))
  if (invalid.length) throw badRequest(`未知权限码: ${invalid.join(', ')}`)

  const [row] = await db
    .insert(users)
    .values({ username, passwordHash: bcrypt.hashSync(password, 10), realName, permissions })
    .returning()

  await audit(c.get('user').id, 'user.create', username)
  return c.json(publicUser(row), 201)
})

/** PUT /users/:id */
userRoutes.put('/:id', requirePermission(PERMISSIONS.ADMIN_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const parsed = updateSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const db = getDb()

  const row = await db.select().from(users).where(eq(users.id, id)).get()
  if (!row) throw notFound('用户不存在')

  await db.update(users).set(parsed.data).where(eq(users.id, id)).run()
  await audit(c.get('user').id, 'user.update', String(id))
  return c.json(publicUser((await db.select().from(users).where(eq(users.id, id)).get())!))
})

/** PUT /users/:id/permissions —— 直接改权限码数组 */
userRoutes.put('/:id/permissions', requirePermission(PERMISSIONS.PERMISSION_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const parsed = permissionsSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const db = getDb()

  const row = await db.select().from(users).where(eq(users.id, id)).get()
  if (!row) throw notFound('用户不存在')

  await db.update(users).set({ permissions: parsed.data.permissions }).where(eq(users.id, id)).run()
  await audit(c.get('user').id, 'user.permissions', String(id), {
    permissions: parsed.data.permissions,
  })
  return c.json(publicUser((await db.select().from(users).where(eq(users.id, id)).get())!))
})

/** DELETE /users/:id */
userRoutes.delete('/:id', requirePermission(PERMISSIONS.ADMIN_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  if (id === c.get('user').id) throw badRequest('不能删除当前登录用户')
  const db = getDb()

  const row = await db.select().from(users).where(eq(users.id, id)).get()
  if (!row) throw notFound('用户不存在')

  // 有外键引用时拒绝删除，返回 409 并提示原因（保留审计/业务数据可追溯）
  const refs = (
    await Promise.all([
      db.select({ id: auditLogs.id }).from(auditLogs).where(eq(auditLogs.userId, id)).get(),
      db.select({ id: activities.id }).from(activities).where(eq(activities.createdBy, id)).get(),
      db.select({ id: attendance.id }).from(attendance).where(eq(attendance.recordedBy, id)).get(),
      db.select({ id: creditRecords.id }).from(creditRecords).where(eq(creditRecords.createdBy, id)).get(),
    ])
  ).filter(Boolean)
  if (refs.length) {
    throw conflict('该用户存在关联的审计日志或业务记录，无法删除；可改为停用账号')
  }

  await db.delete(users).where(eq(users.id, id)).run()
  await audit(c.get('user').id, 'user.delete', row.username)
  return c.body(null, 204)
})

/** GET /api/audit-logs —— 操作日志（顶层路由，单独导出） */
export const auditRoutes = new Hono()
auditRoutes.use('*', requireAuth)
auditRoutes.get('/', requirePermission(PERMISSIONS.ADMIN_MANAGE), async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 100), 500)
  const rows = await getDb().select().from(auditLogs).orderBy(auditLogs.createdAt).all()
  return c.json(rows.slice(-limit).reverse())
})

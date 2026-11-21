import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { semesters } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'

const createSchema = z.object({
  name: z.string().min(1, '学期名称不能为空'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
})

export const semesterRoutes = new Hono()
semesterRoutes.use('*', requireAuth)

/** GET /semesters */
semesterRoutes.get('/', requirePermission(PERMISSIONS.SEMESTER_MANAGE), (c) => {
  return c.json(getDb().select().from(semesters).all())
})

/** POST /semesters */
semesterRoutes.post('/', requirePermission(PERMISSIONS.SEMESTER_MANAGE), async (c) => {
  const parsed = createSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const dup = getDb().select({ id: semesters.id }).from(semesters).where(eq(semesters.name, parsed.data.name)).get()
  if (dup) throw badRequest('学期名称已存在')

  const result = getDb().insert(semesters).values(parsed.data).run()
  const row = getDb().select().from(semesters).where(eq(semesters.id, Number(result.lastInsertRowid))).get()!
  audit(c.get('user').id, 'semester.create', parsed.data.name)
  return c.json(row, 201)
})

/** PUT /semesters/:id/activate —— 设为当前学期（唯一 active） */
semesterRoutes.put('/:id/activate', requirePermission(PERMISSIONS.SEMESTER_MANAGE), (c) => {
  const id = Number(c.req.param('id'))
  const row = getDb().select().from(semesters).where(eq(semesters.id, id)).get()
  if (!row) throw notFound('学期不存在')

  const db = getDb()
  db.transaction((tx) => {
    tx.update(semesters).set({ isActive: false }).run()
    tx.update(semesters).set({ isActive: true }).where(eq(semesters.id, id)).run()
  })
  audit(c.get('user').id, 'semester.activate', row.name)
  return c.json(getDb().select().from(semesters).where(eq(semesters.id, id)).get())
})

/** DELETE /semesters/:id */
semesterRoutes.delete('/:id', requirePermission(PERMISSIONS.SEMESTER_MANAGE), (c) => {
  const id = Number(c.req.param('id'))
  const row = getDb().select().from(semesters).where(eq(semesters.id, id)).get()
  if (!row) throw notFound('学期不存在')
  getDb().delete(semesters).where(eq(semesters.id, id)).run()
  audit(c.get('user').id, 'semester.delete', row.name)
  return c.body(null, 204)
})

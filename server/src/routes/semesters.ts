import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { execBatch } from '../db/context'
import { semesters, activities, creditRecords } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound, conflict } from '../lib/errors'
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
semesterRoutes.get('/', requirePermission(PERMISSIONS.SEMESTER_MANAGE), async (c) => {
  return c.json(await getDb().select().from(semesters).all())
})

/** POST /semesters */
semesterRoutes.post('/', requirePermission(PERMISSIONS.SEMESTER_MANAGE), async (c) => {
  const parsed = createSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const db = getDb()
  const dup = await db
    .select({ id: semesters.id })
    .from(semesters)
    .where(eq(semesters.name, parsed.data.name))
    .get()
  if (dup) throw badRequest('学期名称已存在')

  const [row] = await db.insert(semesters).values(parsed.data).returning()
  await audit(c.get('user').id, 'semester.create', parsed.data.name)
  return c.json(row, 201)
})

/** PUT /semesters/:id/activate —— 设为当前学期（唯一 active） */
semesterRoutes.put('/:id/activate', requirePermission(PERMISSIONS.SEMESTER_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const db = getDb()
  const row = await db.select().from(semesters).where(eq(semesters.id, id)).get()
  if (!row) throw notFound('学期不存在')

  // D1 不支持交互式事务，用 batch 原子提交「全部置 false + 目标置 true」
  await execBatch([
    db.update(semesters).set({ isActive: false }),
    db.update(semesters).set({ isActive: true }).where(eq(semesters.id, id)),
  ])
  await audit(c.get('user').id, 'semester.activate', row.name)
  return c.json(await db.select().from(semesters).where(eq(semesters.id, id)).get())
})

/** DELETE /semesters/:id */
semesterRoutes.delete('/:id', requirePermission(PERMISSIONS.SEMESTER_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const db = getDb()
  const row = await db.select().from(semesters).where(eq(semesters.id, id)).get()
  if (!row) throw notFound('学期不存在')

  // 有活动或积分流水引用时拒绝删除（保留积分历史）
  const hasActivity = await db
    .select({ id: activities.id })
    .from(activities)
    .where(eq(activities.semesterId, id))
    .get()
  const hasCredit = await db
    .select({ id: creditRecords.id })
    .from(creditRecords)
    .where(eq(creditRecords.semesterId, id))
    .get()
  if (hasActivity || hasCredit) {
    throw conflict('该学期下存在活动或积分记录，无法删除；请先删除相关活动与流水')
  }

  await db.delete(semesters).where(eq(semesters.id, id)).run()
  await audit(c.get('user').id, 'semester.delete', row.name)
  return c.body(null, 204)
})

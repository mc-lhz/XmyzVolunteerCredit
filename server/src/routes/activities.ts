import { Hono } from 'hono'
import { eq, desc } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { activities, attendance, creditRecords } from '../db/schema'
import { requireAuth, type AuthUser } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound, conflict } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'

const createSchema = z.object({
  semesterId: z.number().int().positive('学期不能为空'),
  name: z.string().min(1, '活动名称不能为空'),
  type: z.string().optional(),
  credit: z.number().int().default(0),
  activityDate: z.string().optional(),
})

const updateSchema = createSchema.partial()

export const activityRoutes = new Hono()
activityRoutes.use('*', requireAuth)

/** 内部：取活动，不存在则抛 404 */
async function getActivityOr404(id: number) {
  const row = await getDb().select().from(activities).where(eq(activities.id, id)).get()
  if (!row) throw notFound('活动不存在')
  return row
}

/** GET /activities —— 可按学期筛选 */
activityRoutes.get('/', requirePermission(PERMISSIONS.ACTIVITY_MANAGE), async (c) => {
  const semesterId = Number(c.req.query('semesterId'))
  const db = getDb()
  const list = semesterId
    ? await db
        .select()
        .from(activities)
        .where(eq(activities.semesterId, semesterId))
        .orderBy(desc(activities.activityDate))
        .all()
    : await db.select().from(activities).orderBy(desc(activities.activityDate)).all()
  return c.json(list)
})

/** GET /activities/:id */
activityRoutes.get('/:id', requirePermission(PERMISSIONS.ACTIVITY_MANAGE), async (c) => {
  return c.json(await getActivityOr404(Number(c.req.param('id'))))
})

/** POST /activities */
activityRoutes.post('/', requirePermission(PERMISSIONS.ACTIVITY_MANAGE), async (c) => {
  const parsed = createSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const user = c.get('user') as AuthUser
  const [row] = await getDb()
    .insert(activities)
    .values({ ...parsed.data, createdBy: user.id })
    .returning()
  await audit(user.id, 'activity.create', row.name, { credit: row.credit })
  return c.json(row, 201)
})

/** PUT /activities/:id */
activityRoutes.put('/:id', requirePermission(PERMISSIONS.ACTIVITY_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  await getActivityOr404(id)
  const parsed = updateSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  await getDb().update(activities).set(parsed.data).where(eq(activities.id, id)).run()
  await audit(c.get('user').id, 'activity.update', String(id))
  return c.json(await getActivityOr404(id))
})

/** DELETE /activities/:id */
activityRoutes.delete('/:id', requirePermission(PERMISSIONS.ACTIVITY_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const row = await getActivityOr404(id)

  // 有考勤或积分流水引用时拒绝删除（保留积分历史）
  const db = getDb()
  const hasAttendance = await db
    .select({ id: attendance.id })
    .from(attendance)
    .where(eq(attendance.activityId, id))
    .get()
  const hasCredit = await db
    .select({ id: creditRecords.id })
    .from(creditRecords)
    .where(eq(creditRecords.activityId, id))
    .get()
  if (hasAttendance || hasCredit) {
    throw conflict('该活动下存在考勤或积分记录，无法删除；请先撤销相关流水')
  }

  await db.delete(activities).where(eq(activities.id, id)).run()
  await audit(c.get('user').id, 'activity.delete', row.name)
  return c.body(null, 204)
})

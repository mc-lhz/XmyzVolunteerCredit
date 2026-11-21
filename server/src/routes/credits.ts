import { Hono } from 'hono'
import { eq, desc, and } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client'
import { creditRecords, members } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'

const adjustSchema = z.object({
  memberId: z.number().int().positive(),
  semesterId: z.number().int().positive(),
  delta: z.number().int().refine((v) => v !== 0, '分值不能为 0'),
  reason: z.string().min(1, '必须填写原因'),
})

export const creditRoutes = new Hono()
creditRoutes.use('*', requireAuth)

/** POST /credits/adjust —— 手动加减分（可正可负），记入流水 */
creditRoutes.post('/adjust', requirePermission(PERMISSIONS.CREDIT_ADJUST), async (c) => {
  const parsed = adjustSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const { memberId, semesterId, delta, reason } = parsed.data

  const member = getDb().select().from(members).where(eq(members.id, memberId)).get()
  if (!member) throw notFound('成员不存在')

  const result = getDb()
    .insert(creditRecords)
    .values({ memberId, semesterId, delta, reason, createdBy: c.get('user').id })
    .run()
  audit(c.get('user').id, 'credit.adjust', String(memberId), { delta, reason })
  return c.json(
    { id: Number(result.lastInsertRowid), memberId, semesterId, delta, reason },
    201,
  )
})

/** GET /credits/records —— 流水查询（按成员/学期筛选） */
creditRoutes.get('/records', requirePermission(PERMISSIONS.CREDIT_REVIEW), (c) => {
  const memberId = Number(c.req.query('memberId'))
  const semesterId = Number(c.req.query('semesterId'))
  const conditions = []
  if (memberId) conditions.push(eq(creditRecords.memberId, memberId))
  if (semesterId) conditions.push(eq(creditRecords.semesterId, semesterId))
  const where = conditions.length ? and(...conditions) : undefined

  const list = getDb()
    .select({
      id: creditRecords.id,
      memberId: creditRecords.memberId,
      memberName: members.name,
      studentNo: members.studentNo,
      semesterId: creditRecords.semesterId,
      activityId: creditRecords.activityId,
      delta: creditRecords.delta,
      reason: creditRecords.reason,
      createdAt: creditRecords.createdAt,
    })
    .from(creditRecords)
    .innerJoin(members, eq(creditRecords.memberId, members.id))
    .where(where)
    .orderBy(desc(creditRecords.createdAt))
    .limit(500)
    .all()

  return c.json(list)
})

/** DELETE /credits/records/:id —— 撤销一笔流水（可追溯的修正） */
creditRoutes.delete('/records/:id', requirePermission(PERMISSIONS.CREDIT_ADJUST), (c) => {
  const id = Number(c.req.param('id'))
  const row = getDb().select().from(creditRecords).where(eq(creditRecords.id, id)).get()
  if (!row) throw notFound('流水记录不存在')
  getDb().delete(creditRecords).where(eq(creditRecords.id, id)).run()
  audit(c.get('user').id, 'credit.revoke', String(id), { delta: row.delta, reason: row.reason })
  return c.body(null, 204)
})

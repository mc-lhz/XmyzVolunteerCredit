import { Hono } from 'hono'
import { sql } from 'drizzle-orm'
import { eq } from 'drizzle-orm'
import { getDb } from '../db/client'
import { semesters } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { notFound } from '../lib/errors'
import { PERMISSIONS } from '../constants/permissions'

type RankRow = {
  rank: number
  memberId: number
  name: string
  studentNo: string
  className: string | null
  total: number
}

/** 排名查询核心：SUM(delta) + RANK() 窗口函数，SQLite/D1/Postgres 通用 */
async function buildRanking(semesterId: number, limit = 0): Promise<RankRow[]> {
  const db = getDb()
  const limitClause = limit > 0 ? sql`LIMIT ${limit}` : sql``
  return (await db.all(sql`
    SELECT
      RANK() OVER (ORDER BY SUM(c.delta) DESC) AS rank,
      m.id AS memberId,
      m.name AS name,
      m.student_no AS studentNo,
      m.class_name AS className,
      SUM(c.delta) AS total
    FROM credit_records c
    JOIN members m ON m.id = c.member_id
    WHERE c.semester_id = ${semesterId}
    GROUP BY m.id
    ORDER BY rank, m.id
    ${limitClause}
  `)) as RankRow[]
}

/** 解析目标学期：显式 semesterId > 当前 active > 最新 */
async function resolveSemester(explicitId?: number) {
  const db = getDb()
  if (explicitId) {
    const row = await db.select().from(semesters).where(eq(semesters.id, explicitId)).get()
    if (!row) throw notFound('学期不存在')
    return row
  }
  const active = await db.select().from(semesters).where(eq(semesters.isActive, true)).get()
  if (active) return active
  const latest = await db.select().from(semesters).orderBy(sql`id DESC`).get()
  if (!latest) throw notFound('尚未创建学期')
  return latest
}

export const rankingRoutes = new Hono()
rankingRoutes.use('*', requireAuth)

/** GET /ranking?semesterId= —— 完整排名（含学号），需登录 */
rankingRoutes.get('/', requirePermission(PERMISSIONS.RANKING_VIEW), async (c) => {
  const semester = await resolveSemester(Number(c.req.query('semesterId')) || undefined)
  const list = await buildRanking(semester.id)
  return c.json({ semesterId: semester.id, semesterName: semester.name, list })
})

/* ==================== 公开大屏接口 ==================== */

export const displayRoutes = new Hono()

// 简易限流：每 IP 每 10 秒最多 30 次（进程/隔离实例级，够 MVP）
// 注意：Workers 多实例下不精确，如需严格限流请换 Cloudflare Rate Limiting / KV。
const hits = new Map<string, { count: number; resetAt: number }>()
function rateLimited(ip: string): boolean {
  const now = Date.now()
  const rec = hits.get(ip)
  if (!rec || now > rec.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 10_000 })
    return false
  }
  rec.count++
  return rec.count > 30
}

/** GET /display/ranking —— 公开、免登录、脱敏（不含学号），前 N 名 */
displayRoutes.get('/ranking', async (c) => {
  const ip = c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? 'unknown'
  if (rateLimited(ip)) {
    return c.json({ message: '请求过于频繁' }, 429)
  }

  try {
    const semester = await resolveSemester()
    const topN = Math.min(Math.max(Number(c.req.query('top') ?? 20), 1), 100)
    const full = await buildRanking(semester.id, topN)
    // 脱敏：去掉学号，姓名保留（如需可进一步打码），只留排名/姓名/班级/总分
    const list = full.map((r) => ({
      rank: r.rank,
      name: r.name,
      className: r.className,
      total: r.total,
    }))
    return c.json({
      semesterName: semester.name,
      list,
      updatedAt: new Date().toISOString(),
    })
  } catch {
    return c.json({ semesterName: '', list: [], updatedAt: new Date().toISOString() })
  }
})

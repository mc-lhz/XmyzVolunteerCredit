import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import ExcelJS from 'exceljs'
import { getDb } from '../db/client'
import { attendance, members, activities } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'
import { recordAttendance } from '../services/attendance'

const manualSchema = z.object({
  records: z
    .array(
      z.object({
        memberId: z.number().int().positive(),
        status: z.enum(['present', 'absent', 'leave']).default('present'),
      }),
    )
    .min(1, '至少提交一条考勤'),
})

export const attendanceRoutes = new Hono()
attendanceRoutes.use('*', requireAuth)

/** GET /activities/:activityId/attendance —— 某活动的考勤名单 */
attendanceRoutes.get('/', requirePermission(PERMISSIONS.ATTENDANCE_RECORD), async (c) => {
  const activityId = Number(c.req.param('activityId'))
  const db = getDb()
  const activity = await db.select().from(activities).where(eq(activities.id, activityId)).get()
  if (!activity) throw notFound('活动不存在')

  const list = await db
    .select({
      id: attendance.id,
      memberId: attendance.memberId,
      name: members.name,
      studentNo: members.studentNo,
      className: members.className,
      status: attendance.status,
      recordedAt: attendance.recordedAt,
    })
    .from(attendance)
    .innerJoin(members, eq(attendance.memberId, members.id))
    .where(eq(attendance.activityId, activityId))
    .all()

  return c.json({ activityId, activityName: activity.name, credit: activity.credit, list })
})

/** POST /activities/:activityId/attendance —— 手动点名 + 自动加分 */
attendanceRoutes.post('/', requirePermission(PERMISSIONS.ATTENDANCE_RECORD), async (c) => {
  const activityId = Number(c.req.param('activityId'))
  const parsed = manualSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)

  const result = await recordAttendance(activityId, parsed.data.records, c.get('user').id)
  await audit(c.get('user').id, 'attendance.record', String(activityId), result)
  return c.json(result, 201)
})

/**
 * POST /activities/:activityId/attendance/import —— 导入考勤表 xlsx
 * 表头：学号 / 出勤状态（到/缺/假）。按学号匹配成员，未匹配跳过。
 */
attendanceRoutes.post('/import', requirePermission(PERMISSIONS.ATTENDANCE_IMPORT), async (c) => {
  const activityId = Number(c.req.param('activityId'))
  const db = getDb()
  const activity = await db.select().from(activities).where(eq(activities.id, activityId)).get()
  if (!activity) throw notFound('活动不存在')

  const formData = await c.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) throw badRequest('缺少 file 文件')

  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const ws = wb.worksheets[0]
  if (!ws) throw badRequest('xlsx 无工作表')

  const headers: string[] = []
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col - 1] = String(cell.value ?? '').trim()
  })
  const findCol = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => (h ?? '').includes(n)))
  const noC = findCol(['学号', '编号', 'student'])
  const statusC = findCol(['状态', '出勤', '考勤', 'status'])
  if (noC < 0) throw badRequest('表头需包含「学号」列')

  // 学号 -> memberId 映射
  const allMembers = await db
    .select({ id: members.id, studentNo: members.studentNo })
    .from(members)
    .all()
  const byNo = new Map(allMembers.map((m) => [m.studentNo, m.id]))

  const inputs: { memberId: number; status: string }[] = []
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return
    const cell = (idx: number) => (idx >= 0 ? String(row.getCell(idx + 1).value ?? '').trim() : '')
    const studentNo = cell(noC)
    const memberId = byNo.get(studentNo)
    if (!memberId) return
    const raw = statusC >= 0 ? cell(statusC) : '到'
    const status = raw.includes('缺') ? 'absent' : raw.includes('假') ? 'leave' : 'present'
    inputs.push({ memberId, status })
  })
  if (!inputs.length) throw badRequest('未匹配到任何有效成员')

  const result = await recordAttendance(activityId, inputs, c.get('user').id)
  await audit(c.get('user').id, 'attendance.import', String(activityId), {
    file: file.name,
    ...result,
  })
  return c.json(result, 201)
})

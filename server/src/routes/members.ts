import { Hono } from 'hono'
import { eq, like, or, count } from 'drizzle-orm'
import { z } from 'zod'
import ExcelJS from 'exceljs'
import { getDb } from '../db/client'
import { members } from '../db/schema'
import { requireAuth } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'
import { badRequest, notFound, conflict } from '../lib/errors'
import { audit } from '../lib/audit'
import { PERMISSIONS } from '../constants/permissions'

const createSchema = z.object({
  name: z.string().min(1, '姓名不能为空'),
  studentNo: z.string().min(1, '学号不能为空'),
  className: z.string().optional(),
  grade: z.string().optional(),
  phone: z.string().optional(),
})

const updateSchema = createSchema.partial().extend({ status: z.boolean().optional() })

export const memberRoutes = new Hono()
memberRoutes.use('*', requireAuth)

/** GET /members —— 分页 + 搜索 */
memberRoutes.get('/', requirePermission(PERMISSIONS.MEMBER_READ), async (c) => {
  const page = Math.max(Number(c.req.query('page') ?? 1), 1)
  const pageSize = Math.min(Number(c.req.query('pageSize') ?? 20), 200)
  const keyword = c.req.query('keyword')?.trim()

  const db = getDb()
  const where = keyword
    ? or(like(members.name, `%${keyword}%`), like(members.studentNo, `%${keyword}%`))
    : undefined
  const totalRow = await db.select({ value: count() }).from(members).where(where).get()
  const total = totalRow!.value
  const list = await db
    .select()
    .from(members)
    .where(where)
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .all()

  return c.json({ list, total, page, pageSize })
})

/** GET /members/:id */
memberRoutes.get('/:id', requirePermission(PERMISSIONS.MEMBER_READ), async (c) => {
  const row = await getDb()
    .select()
    .from(members)
    .where(eq(members.id, Number(c.req.param('id'))))
    .get()
  if (!row) throw notFound('成员不存在')
  return c.json(row)
})

/** POST /members */
memberRoutes.post('/', requirePermission(PERMISSIONS.MEMBER_MANAGE), async (c) => {
  const parsed = createSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const db = getDb()
  const exists = await db
    .select({ id: members.id })
    .from(members)
    .where(eq(members.studentNo, parsed.data.studentNo))
    .get()
  if (exists) throw conflict('学号已存在')

  const [row] = await db.insert(members).values(parsed.data).returning()
  await audit(c.get('user').id, 'member.create', parsed.data.studentNo)
  return c.json(row, 201)
})

/** PUT /members/:id */
memberRoutes.put('/:id', requirePermission(PERMISSIONS.MEMBER_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const parsed = updateSchema.safeParse(await c.req.json())
  if (!parsed.success) throw badRequest('参数校验失败', parsed.error.issues)
  const db = getDb()
  const row = await db.select().from(members).where(eq(members.id, id)).get()
  if (!row) throw notFound('成员不存在')

  if (parsed.data.studentNo && parsed.data.studentNo !== row.studentNo) {
    const dup = await db
      .select({ id: members.id })
      .from(members)
      .where(eq(members.studentNo, parsed.data.studentNo))
      .get()
    if (dup) throw conflict('学号已存在')
  }
  await db.update(members).set(parsed.data).where(eq(members.id, id)).run()
  await audit(c.get('user').id, 'member.update', String(id))
  const updated = await db.select().from(members).where(eq(members.id, id)).get()
  return c.json(updated)
})

/** DELETE /members/:id */
memberRoutes.delete('/:id', requirePermission(PERMISSIONS.MEMBER_MANAGE), async (c) => {
  const id = Number(c.req.param('id'))
  const db = getDb()
  const row = await db.select().from(members).where(eq(members.id, id)).get()
  if (!row) throw notFound('成员不存在')
  await db.delete(members).where(eq(members.id, id)).run()
  await audit(c.get('user').id, 'member.delete', row.studentNo)
  return c.body(null, 204)
})

/**
 * POST /members/import —— 后端通用 xlsx 导入（备用通道）
 * MVP 前端圈选用 Univer（后续）；此处接收上传的 xlsx 直接解析入库。
 * 表头映射：姓名 / 学号 / 班级 / 年级 / 电话（按列名匹配，容错）
 */
memberRoutes.post('/import', requirePermission(PERMISSIONS.MEMBER_IMPORT), async (c) => {
  const formData = await c.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) throw badRequest('缺少 file 文件')

  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const ws = wb.worksheets[0]
  if (!ws) throw badRequest('xlsx 无工作表')

  const headers: string[] = []
  // ExcelJS eachCell 的列号从 1 开始，转成 0-based 数组下标
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col - 1] = String(cell.value ?? '').trim()
  })
  const col = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => (h ?? '').includes(n)))
  const nameC = col(['姓名', 'name'])
  const noC = col(['学号', '编号', 'student'])
  const classC = col(['班级', 'class'])
  const gradeC = col(['年级', 'grade'])
  const phoneC = col(['电话', '手机', 'phone'])
  if (nameC < 0 || noC < 0) throw badRequest('表头需包含「姓名」和「学号」列')

  // 先收集行数据（ExcelJS 的 eachRow 是同步回调，不能在里面 await）
  const rows: {
    name: string
    studentNo: string
    className?: string
    grade?: string
    phone?: string
  }[] = []
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return
    const cell = (idx: number) => (idx >= 0 ? String(row.getCell(idx + 1).value ?? '').trim() : '')
    const name = cell(nameC)
    const studentNo = cell(noC)
    if (!name || !studentNo) return
    rows.push({
      name,
      studentNo,
      className: cell(classC) || undefined,
      grade: cell(gradeC) || undefined,
      phone: cell(phoneC) || undefined,
    })
  })

  const db = getDb()
  let created = 0
  let skipped = 0
  for (const r of rows) {
    const exists = await db
      .select({ id: members.id })
      .from(members)
      .where(eq(members.studentNo, r.studentNo))
      .get()
    if (exists) {
      skipped++
      continue
    }
    await db.insert(members).values(r).run()
    created++
  }

  await audit(c.get('user').id, 'member.import', `xlsx:${file.name}`, { created, skipped })
  return c.json({ created, skipped, total: created + skipped }, 201)
})

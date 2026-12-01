import { eq, and, inArray } from 'drizzle-orm'
import { getDb } from '../db/client'
import { execBatch } from '../db/context'
import { attendance, creditRecords, members, activities } from '../db/schema'
import { conflict, badRequest } from '../lib/errors'

export type AttendanceInput = { memberId: number; status?: string }

/**
 * 核心：考勤提交 + 自动加分（原子）
 * - 只给 status='present' 的成员按活动 credit 加分
 * - 唯一键 (activity_id, member_id) 防重复：已存在则跳过（幂等）
 * - D1 用 batch 原子提交；本地用 better-sqlite3 transaction
 * - 返回 { created, skipped, credited }
 */
export async function recordAttendance(
  activityId: number,
  inputs: AttendanceInput[],
  recordedBy: number,
) {
  const db = getDb()
  const activity = await db.select().from(activities).where(eq(activities.id, activityId)).get()
  if (!activity) throw conflict('活动不存在')

  // 校验 memberId 都存在
  const ids = [...new Set(inputs.map((i) => i.memberId))]
  const found = ids.length
    ? await db.select({ id: members.id }).from(members).where(inArray(members.id, ids)).all()
    : []
  const foundSet = new Set(found.map((m) => m.id))
  const missing = ids.filter((id) => !foundSet.has(id))
  if (missing.length) throw badRequest(`成员不存在: ${missing.join(', ')}`)

  // 已存在的考勤（去重）
  const existing = ids.length
    ? await db
        .select({ memberId: attendance.memberId })
        .from(attendance)
        .where(and(eq(attendance.activityId, activityId), inArray(attendance.memberId, ids)))
        .all()
    : []
  const existingSet = new Set(existing.map((e) => e.memberId))

  let created = 0
  let skipped = 0
  let credited = 0
  const queries: unknown[] = []

  for (const input of inputs) {
    if (existingSet.has(input.memberId)) {
      skipped++
      continue
    }
    const status = input.status ?? 'present'
    queries.push(
      db
        .insert(attendance)
        .values({ activityId, memberId: input.memberId, status, recordedBy }),
    )
    created++

    if (status === 'present' && activity.credit !== 0) {
      queries.push(
        db.insert(creditRecords).values({
          memberId: input.memberId,
          semesterId: activity.semesterId,
          activityId,
          delta: activity.credit,
          reason: `活动考勤：${activity.name}`,
          createdBy: recordedBy,
        }),
      )
      credited++
    }
  }

  // 原子提交：写考勤 + 写分数流水
  await execBatch(queries)

  return { created, skipped, credited, creditPerPresent: activity.credit }
}

import { getDb } from '../db/client'
import { auditLogs } from '../db/schema'

/** 记录一条操作日志（所有写操作调用） */
export function audit(
  userId: number | null | undefined,
  action: string,
  target?: string,
  detail?: Record<string, unknown>,
) {
  getDb()
    .insert(auditLogs)
    .values({ userId: userId ?? null, action, target, detail })
    .run()
}

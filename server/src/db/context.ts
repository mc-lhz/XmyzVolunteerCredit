import { AsyncLocalStorage } from 'node:async_hooks'
import type { AppDb } from './client'

/**
 * 每请求数据库上下文（AsyncLocalStorage）：
 * - Node 本地：better-sqlite3 实例（isD1 = false）
 * - Cloudflare Workers：D1 实例（isD1 = true）
 * 业务代码通过 getDb() / execBatch() 统一访问，不感知底层驱动。
 */
export type DbContext = {
  db: AppDb
  isD1: boolean
}

const als = new AsyncLocalStorage<DbContext>()

/** 在指定 db 上下文中执行（入口中间件 / 本地脚本使用） */
export function runWithDb<T>(ctx: DbContext, fn: () => T): T {
  return als.run(ctx, fn)
}

/** 取当前请求的 db 上下文，未初始化则抛错 */
export function getDbContext(): DbContext {
  const ctx = als.getStore()
  if (!ctx) {
    throw new Error('DbContext 未初始化：请通过 runWithDb() 注入（请求中间件或本地脚本）')
  }
  return ctx
}

/**
 * 批量执行（原子）：
 * - D1：使用 db.batch()（D1 不支持交互式事务，batch 为原子提交）
 * - 本地 better-sqlite3：包在同步 transaction 中逐条 run
 * 入参为 drizzle 查询构造器数组（insert/update）。
 */
export async function execBatch(queries: unknown[]): Promise<unknown> {
  const { db, isD1 } = getDbContext()
  if (queries.length === 0) return []
  if (isD1) {
    return (db as unknown as { batch: (q: unknown[]) => Promise<unknown> }).batch(queries)
  }
  return (db as unknown as {
    transaction: (fn: () => void) => unknown
  }).transaction(() => {
    for (const q of queries) {
      ;(q as { run: () => unknown }).run()
    }
  })
}

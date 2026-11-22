import Database from 'better-sqlite3'
import { drizzle as drizzleLocal } from 'drizzle-orm/better-sqlite3'
import { drizzle as drizzleD1 } from 'drizzle-orm/d1'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import * as schema from './schema'

/**
 * 数据库兼容层：
 * 本地 better-sqlite3（文件库）与 Cloudflare D1 共用同一份 schema。
 * - 本地开发：createDb() 不传参，读 DB_PATH 环境变量（默认 ./data/volunteer_credit.db）
 * - Workers：createDb(env) 传入含 DB binding 的 env，自动切到 D1 driver
 * 业务代码只依赖 AppDb 类型，不感知底层驱动。
 */
export type AppDb = ReturnType<typeof drizzleLocal<typeof schema>>

// D1 binding 的最小结构声明，避免强依赖 @cloudflare/workers-types
type D1Binding = Parameters<typeof drizzleD1>[0]
type WorkerEnv = { DB: D1Binding }

let localDb: AppDb | null = null

export function createDb(env?: WorkerEnv): AppDb {
  if (env?.DB) {
    return drizzleD1(env.DB, { schema }) as unknown as AppDb
  }
  const dbPath = process.env.DB_PATH ?? './data/volunteer_credit.db'
  // 新环境（clone 后 data/ 被 gitignore）或自定义 DB_PATH 时父目录可能不存在，
  // better-sqlite3 会直接抛错；此处确保目录存在，再打开数据库。
  mkdirSync(dirname(dbPath), { recursive: true })
  const sqlite = new Database(dbPath)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  return drizzleLocal(sqlite, { schema })
}

/** 本地单例连接（Hono 应用注入用） */
export function getDb(): AppDb {
  if (!localDb) localDb = createDb()
  return localDb
}

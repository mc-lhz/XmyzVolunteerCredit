import Database from 'better-sqlite3'
import { drizzle as drizzleLocal } from 'drizzle-orm/better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import * as schema from './schema'
import type { AppDb } from './client'

/**
 * 本地开发 / 脚本用的 better-sqlite3 连接。
 * 只在 Node 侧（index.ts、db/*.ts 脚本）引入，**绝不能** 被 Worker 引用。
 *
 * 返回类型 cast 成 AppDb（D1 异步类型），以便调用方统一用 await。
 * 实际上 better-sqlite3 是同步的，await 同步值直接得到结果。
 */
export function createLocalDb(
  dbPath = process.env.DB_PATH ?? './data/volunteer_credit.db',
): AppDb {
  mkdirSync(dirname(dbPath), { recursive: true })
  const sqlite = new Database(dbPath)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  return drizzleLocal(sqlite, { schema }) as unknown as AppDb
}

import { drizzle as drizzleD1 } from 'drizzle-orm/d1'
import { getDbContext } from './context'
import * as schema from './schema'

/**
 * 数据库兼容层的「D1 侧」。
 *
 * 类型以 Cloudflare D1 驱动为准（D1 的 query 是异步的，.get()/.all()/.run() 返回 Promise）。
 * 本地 better-sqlite3 实例在 db/local.ts 中 cast 成同一 AppDb 类型，因此业务代码可用
 * 同一份 await 写法同时跑在 Node 与 Workers 上（await 同步值同样成立）。
 *
 * 注意：本文件刻意 **不** 静态 import better-sqlite3 / node:fs，避免被 Worker 打包。
 */
export type AppDb = ReturnType<typeof drizzleD1<typeof schema>>

export type D1Binding = Parameters<typeof drizzleD1>[0]

/** 用 D1 binding 构造 AppDb（Workers 入口） */
export function createDbFromD1(binding: D1Binding): AppDb {
  return drizzleD1(binding, { schema })
}

/** 取当前请求注入的 db（详见 db/context.ts） */
export function getDb(): AppDb {
  return getDbContext().db
}

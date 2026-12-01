import { serve } from '@hono/node-server'
import { app } from './app'
import { createLocalDb } from './db/local'
import { runWithDb, type DbContext } from './db/context'

/**
 * 本地 Node 入口（pnpm dev / pnpm start）。
 * Workers 入口见 worker.ts。
 *
 * 启动时建一个 better-sqlite3 连接，并在每个请求的 AsyncLocalStorage
 * 上下文中注入，业务代码统一通过 getDb() 访问。
 */
const port = Number(process.env.PORT ?? 8787)
const context: DbContext = { db: createLocalDb(), isD1: false }

serve(
  {
    fetch: (req) => runWithDb(context, () => app.fetch(req)),
    port,
  },
  () => {
    console.log(`[server] listening on http://localhost:${port}`)
  },
)

export type { AppType } from './app'

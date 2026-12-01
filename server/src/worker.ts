import { createApp } from './app'
import { createDbFromD1 } from './db/client'
import { runWithDb } from './db/context'

/**
 * Cloudflare Workers 入口。
 *
 * 每个请求用 env.DB（D1 binding）构造 drizzle 实例，注入 AsyncLocalStorage，
 * 再交给 Hono 处理（静态资源由 assets 绑定直出，/api/* 命中 Worker）。
 */
type Env = {
  DB: Parameters<typeof createDbFromD1>[0]
  JWT_SECRET?: string
  JWT_EXPIRES?: string
}

// Workers 运行时注入的执行上下文（避免依赖全局类型）
type ExecutionContext = unknown

const app = createApp()

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const db = createDbFromD1(env.DB)
    return runWithDb({ db, isD1: true }, () =>
      app.fetch(request, env as never, ctx as never),
    )
  },
}

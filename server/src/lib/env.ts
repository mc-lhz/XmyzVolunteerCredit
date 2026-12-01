import type { Context } from 'hono'

/**
 * 运行时配置读取：
 * - Cloudflare Workers：从 c.env（bindings / secret）读
 * - Node 本地：从 process.env 读
 * 统一封装，避免在模块顶层读 process.env（Worker 里取不到）。
 */
type EnvLike = {
  JWT_SECRET?: string
  JWT_EXPIRES?: string
}

function readEnv(c: Context): EnvLike {
  const fromWorker = (c.env ?? {}) as EnvLike
  const fromNode =
    typeof process !== 'undefined' && process.env ? (process.env as EnvLike) : {}
  return {
    JWT_SECRET: fromWorker.JWT_SECRET ?? fromNode.JWT_SECRET,
    JWT_EXPIRES: fromWorker.JWT_EXPIRES ?? fromNode.JWT_EXPIRES,
  }
}

export function getJwtSecret(c: Context): string {
  return readEnv(c).JWT_SECRET ?? 'dev-only-secret-change-before-prod'
}

export function getJwtExpires(c: Context): string {
  return readEnv(c).JWT_EXPIRES ?? '7d'
}

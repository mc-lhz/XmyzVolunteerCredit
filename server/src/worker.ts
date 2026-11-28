import { createApp } from './app'

/**
 * Cloudflare Workers 入口。
 *
 * 注意：当前后端业务代码仍是同步 better-sqlite3 实现，尚未完成 D1 异步化改造。
 * 本入口先提供可构建骨架；真正能在 Workers 上跑通需按 docs/Cloudflare部署方案.md
 * 完成：数据库按请求注入、全量 async 化、事务改 batch、JWT 密钥从 env 读取。
 */
const app = createApp()

export default app

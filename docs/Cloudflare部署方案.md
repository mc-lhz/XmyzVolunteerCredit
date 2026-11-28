# Cloudflare 部署方案

> 状态：**配置层已落地，业务代码改造待实施**。
>
> - 已完成：`server/wrangler.jsonc`、`server/src/worker.ts` Worker 入口、部署脚本、wrangler 依赖。经 `wrangler deploy --dry-run` 校验通过，绑定（D1/ASSETS/JWT）与静态资源均正确识别。
> - 待实施：下方"改造清单"第 4.1–4.4 节（D1 注入、全量 async 化、事务改 batch、JWT/env）。**当前直接部署后 API 会 500**（同步 `better-sqlite3` 在 Workers 不可用），静态页面可用。
>
> 本文评估当前项目部署到 Cloudflare 的可行性、推荐架构、改造清单、配置样例与部署 runbook。

## 一、结论先行

当前项目**不能直接部署到 Cloudflare Workers**。代码里的"数据库兼容层"只做到了 schema 共享和 `createDb(env)` 的函数形状，但**没有一处业务代码真正接入 D1**。直接部署会在启动或首次请求时失败。

要实现 CF 部署，需要一次**中等规模改造**：核心是把同步的 better-sqlite3 调用改成异步的 D1 调用，并把数据库实例从全局单例改成按请求注入。

好消息是：架构方向清晰、改造范围可控、不推翻现有设计。推荐采用 **单个 Worker 同时托管前端静态资源 + API + D1** 的现代方案。

## 二、当前代码的 6 个阻塞点

| # | 问题 | 根因 | 后果 |
|---|---|---|---|
| 1 | 全部 `getDb()` 无参调用 | 内部 `createDb()` 无 env 走本地分支；`import Database from 'better-sqlite3'` 是顶层静态导入 | Workers 无原生模块、无文件系统，加载即失败；D1 分支形同虚设 |
| 2 | 全代码库同步查询 `.get()/.all()/.run()` | better-sqlite3 同步 API；`AppDb` 类型也是同步的 | D1 全部查询返回 Promise，同步写法失效（最大工作量，约 60+ 处） |
| 3 | `db.transaction()` | `services/attendance.ts`、`semesters.ts` 用同步事务 | D1 不支持 `BEGIN/COMMIT`，必须改 `db.batch()` |
| 4 | `process.env.JWT_SECRET` | `auth.ts` 模块顶层读取环境变量 | Workers 无 `process.env`；密钥泄露为默认值且无法配置 |
| 5 | `port` / `serve()` 启动 | `index.ts` 用 `@hono/node-server` 监听端口 | Workers 用 `export default app`，无监听进程 |
| 6 | 前端 `/api` 走 vite 反代 | 开发期 proxy 指向 localhost:8787 | 生产需要静态资源与 API 同域，并配置路由优先级避免 SPA fallback 拦截 API |

补充：`drizzle.config.ts` 当前是普通 sqlite 本地配置（`dialect: 'sqlite'` + 本地 url），迁移文件在 `server/drizzle/`，这套 SQL 可复用给 D1，但应用方式要从本地脚本改为 Wrangler。

## 三、推荐架构

Cloudflare 现在推荐"一个 Worker 打包前后端 + D1"，而非 Pages + Worker 分离：

```
浏览器
  │
  ▼
Cloudflare Worker  (xmyz-volunteer-credit)
  ├─ 静态资源  /, /assets/*, 任意前端路由  →  assets 目录(Vue dist)，边缘缓存直接返回
  └─ API       /api/*                       →  Hono 路由
                                                │
                                                ▼
                                           D1 数据库 (volunteer_credit)
```

关键点：
- 用 `assets.run_worker_first = ["/api/*"]`，确保 API 请求先进 Worker，不被 SPA fallback 拦成 index.html
- Worker 用 ES Module 格式 `export default app`（不能用 `{ fetch: app.fetch }`）
- 前端 `baseURL: '/api'` 保持不变，同域无需改前端请求地址

## 四、改造清单（文件级）

### 4.1 数据库注入：单例 → 按请求注入

目标：Workers 里从 `c.env.DB` 建 D1 连接，本地仍用 better-sqlite3，业务代码统一拿 db。

- `server/src/db/client.ts`
  - 移除顶层 `import Database from 'better-sqlite3'` 和 `node:fs`/`node:path`（Workers 无法加载）
  - 拆成两个工厂：`createLocalDb()`（保留 better-sqlite3，仅本地脚本用）和 `createDbFromEnv(env)`（D1）
  - 定义统一 `AppDb` 类型为两者联合或用 D1 类型为准
- 新增 `server/src/db/context.ts`
  - 用 `AsyncLocalStorage` 在每个请求开始时注入 db，提供 `getDb()` 从上下文读取（这样业务代码调用点几乎不用改签名，只需改 await）
  - Workers 需开启 `nodejs_compat` 兼容标志以使用 `node:async_hooks`
- 新增 Hono 中间件 `server/src/middleware/db.ts`
  - `c.env.DB` → `drizzle(env.DB, { schema })` → 存入 ALS → `await next()`
  - 在 `app.ts` 里 `app.use('*', dbMiddleware)`
- 影响：`middleware/auth.ts`、`lib/audit.ts`、`services/attendance.ts`、全部 `routes/*.ts` 的 `getDb()` 调用改为从 ALS 取

### 4.2 全量异步化（最大工作量）

- `AppDb` 类型切到 D1 后，所有同步调用改异步：
  - `.get()` → `await .get()`
  - `.all()` → `await .all()`
  - `.run()` → `await .run()`
  - `db.all(sql\`...\`)` → `await db.all(sql\`...\`)`（`routes/ranking.ts` 的排名查询）
- 涉及函数全部改 `async`：`resolveUser`、`audit`、`recordAttendance`、所有路由 handler
- `return c.json(...)` 里若含 await 结果需先取变量

### 4.3 事务改 batch

- `server/src/services/attendance.ts`：当前用 `db.transaction((tx) => { ... })` 循环写考勤 + 流水
  - 改为先查出已存在考勤（去重），构造 `insert(attendance).values(...)` 和 `insert(creditRecords).values(...)` 的语句数组，用 `await db.batch([...])` 一次性提交
- `server/src/routes/semesters.ts` 的 `activate`：
  - 当前事务先全部置 false 再置 true，改为 `db.batch([update all false, update target true])`

### 4.4 JWT 密钥改为 env 注入

- `server/src/middleware/auth.ts`
  - 移除模块顶层 `process.env.JWT_SECRET` / `JWT_EXPIRES`
  - `signToken` / `resolveUser` 增加 secret 参数，或从 `c.env` 读取（通过ALS或中间件传）
  - 本地开发从 `process.env` 读，Workers 从 `c.env.JWT_SECRET` 读，做一层适配
  - 生产用 `wrangler secret put JWT_SECRET` 注入

### 4.5 Worker 入口

- 新增 `server/src/worker.ts`：
  ```ts
  import { createApp } from './app'
  const app = createApp()
  export default app   // ES Module 格式，Hono 自带 fetch
  ```
- `wrangler.jsonc` 的 `main` 指向 `server/src/worker.ts`
- 保留 `index.ts`（node-server）供本地 `pnpm dev` 使用

### 4.6 前端静态资源托管

- 构建产物 `web/dist/` 作为 assets 目录
- `wrangler.jsonc`：
  ```jsonc
  {
    "assets": {
      "directory": "../web/dist",
      "binding": "ASSETS",
      "not_found_handling": "single-page-application",
      "run_worker_first": ["/api/*"]
    }
  }
  ```
- 前端 `baseURL: '/api'` 不变

### 4.7 依赖与兼容标志

- 新增 devDependency：`wrangler`、`@cloudflare/workers-types`
- `wrangler.jsonc` 加 `"compatibility_flags": ["nodejs_compat"]`（为 `node:async_hooks`）
- 确认 `jose`（Web Crypto，Workers 原生支持）、`bcryptjs`（纯 JS）、`exceljs`（纯 JS）在 Workers 可用；`drizzle-orm/d1` 已支持

## 五、配置样例

### wrangler.jsonc（放在 server/ 或仓库根，二选一，本文以 server/ 为例）

```jsonc
{
  "name": "xmyz-volunteer-credit",
  "main": "src/worker.ts",
  "compatibility_date": "2025-01-01",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "../web/dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "volunteer_credit",
      "database_id": "<由 wrangler d1 create 返回>",
      "migrations_dir": "./drizzle"
    }
  ],
  "vars": {
    "JWT_EXPIRES": "7d"
  }
}
```

> 注意：`JWT_SECRET` **不要**放 `vars`（明文），用 `wrangler secret put`。

### 根 package.json 追加脚本

```json
"deploy:cf": "pnpm --filter @xmyz/web build && wrangler deploy --config server/wrangler.jsonc",
"cf:d1:migrate:local": "wrangler d1 migrations apply volunteer_credit --local --config server/wrangler.jsonc",
"cf:d1:migrate:remote": "wrangler d1 migrations apply volunteer_credit --remote --config server/wrangler.jsonc",
"cf:secret": "wrangler secret put JWT_SECRET --config server/wrangler.jsonc"
```

### drizzle.config.ts（保持本地迁移生成即可）

现状可保留。迁移 SQL 由它生成到 `server/drizzle/`，D1 侧由 Wrangler 读取同一目录应用，无需改。

## 六、数据库迁移与种子数据

### 迁移

`server/drizzle/0000_plain_the_order.sql` 这套建表 SQL 可复用。用 Wrangler 应用到 D1：

```bash
# 本地模拟（生成 .wrangler/state）
wrangler d1 migrations apply volunteer_credit --local --config server/wrangler.jsonc
# 生产
wrangler d1 migrations apply volunteer_credit --remote --config server/wrangler.jsonc
```

> `migrations_dir` 必须指向 `./drizzle`，否则 Wrangler 找不到迁移。

### 种子数据（管理员账号）

本地 `db:seed.ts` 用 better-sqlite3，D1 里不能用。两种方案：

- **方案 A（推荐）**：用 Wrangler 执行 SQL 插入，密码 hash 用 bcryptjs 预先生成：
  ```bash
  wrangler d1 execute volunteer_credit --remote --config server/wrangler.jsonc \
    --command "INSERT INTO users (username,password_hash,real_name,permissions,status,created_at) VALUES ('admin','<bcrypt-hash>','超级管理员','<14项权限JSON>',1,$(date +%s000))"
  ```
- **方案 B**：部署一个一次性 seed Worker 端点，调用后删除。

无论哪种，上线后**必须改默认密码**。

## 七、部署 runbook（改造完成后的完整流程）

```bash
# ── 一次性准备（你本机，需 CF 账号）──
npx wrangler login
npx wrangler d1 create volunteer_credit      # 记下 database_id，填入 wrangler.jsonc

# ── 每次部署 ──
pnpm install
pnpm db:generate                             # 若 schema 有变，生成迁移 SQL
pnpm cf:d1:migrate:local                     # 本地验证迁移
pnpm cf:d1:migrate:remote                    # 应用到生产 D1
pnpm cf:secret                               # 首次设置 JWT_SECRET（交互输入）
pnpm deploy:cf                               # 构建前端 + 部署 Worker（含 assets）
```

部署后验证：
```bash
curl https://<worker>.workers.dev/health
curl https://<worker>.workers.dev/api/display/ranking
# 浏览器访问 Worker 域名，确认前端加载 + 登录可用
```

> 沙箱环境没有你的 Cloudflare 凭证，也不应该持有。`wrangler login` / `d1 create` / `deploy` 这些需要你在本机执行；我能做的是把代码、配置、脚本全部准备好并测试通过。

## 八、风险与注意事项

1. **AsyncLocalStorage + nodejs_compat**：这是让业务代码少改动的关键，但需确认 Workers 的 `nodejs_compat` 版本支持 `node:async_hooks`。若不支持，退路是把 db 作为参数沿调用链显式传递（改动更大）。
2. **D1 异步 API 与 `.get()` 语义**：D1 的 drizzle 驱动 `.get()` 返回 Promise，务必全量 `await`，否则会拿到 Promise 对象而非数据行。
3. **batch 顺序**：考勤去重逻辑要在 batch 之外先查重，避免并发重复加分。
4. **免费套餐 429**：`run_worker_first` 会让 `/api/*` 每次都触发 Worker 计费请求，免费额度用尽会 429；流量大建议升级付费计划。
5. **渐进式发布的静态资源 404**：Vite 带哈希文件名，渐进发布期可能出现资源 404，建议用即时切换部署。
6. **迁移不可逆**：应用 D1 迁移前先 `--local` 验证；drizzle 改 default 可能生成"重建表"的危险 SQL，应用前务必读一遍。
7. **ExcelJS**：纯 JS，Workers 可用，但大文件解析受 Workers 内存/CPU 限制，xlsx 导入需实测大文件场景。

## 九、工作量评估

| 任务 | 预估 | 说明 |
|---|---|---|
| 数据库注入 + ALS + 中间件 | 中 | 基础设施，一次做好 |
| 全量 async 化（60+ 处） | 大 | 机械改动但需逐处验证 |
| 事务改 batch（2 处） | 中 | 需重写去重逻辑 |
| JWT/env 改造 | 小 | 局部改动 |
| Worker 入口 + wrangler 配置 | 小 | 新增文件 |
| 迁移 + 种子 + runbook | 小 | 文档与脚本 |
| 联调与验证 | 中 | 本地 wrangler dev 跑通业务流程 |

**总体：中等偏大改造**，但风险可控、路径清晰。核心风险点是 async 化和 ALS，其余为标准配置。

## 十、待你确认的决策点

1. **托管形态**：单 Worker（前端+API+D1）确认走这个方案？
2. **本地 dev 是否保留**：建议保留 `index.ts`（node-server）用于本地开发，Worker 入口独立；确认？
3. **种子方案**：方案 A（SQL 插入）还是方案 B（一次性 Worker）？默认 A。
4. **是否现在开工**：确认后我按改造清单逐项实施，每完成一小块即测试并 push。

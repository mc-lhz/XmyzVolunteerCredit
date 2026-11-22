# XmyzVolunteerCredit

志愿者协会分数服务。名单导入 / 考勤点名 / 自动加分 / 学期排名 / 公示大屏。

> 参考项目：[XMYZStudentVue](https://github.com/mc-lhz/XMYZStudentVue)（厦门一中学生社区前端）

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Vue 3 + Vite + Pinia + Vue Router + Element Plus |
| 后端 | Hono（Node.js 22 本地 / 将来 Cloudflare Workers） |
| 数据库 | SQLite（better-sqlite3）+ Drizzle ORM，库名 `volunteer_credit` |
| 认证 | JWT Bearer（JWT 只放 userId，权限实时从 users 表读） |
| 测试 | Vitest（单元/接口）+ Playwright（E2E） |

## 目录结构

```
XmyzVolunteerCredit/
├── server/    # Hono 后端
├── web/       # Vue 3 前端
└── docs/      # 设计文档
```

## 快速开始

```bash
pnpm install
pnpm db:init    # 初始化数据库（建表 + 创建默认管理员），可重复执行
pnpm dev        # 并行启动前后端
```

> **必须**先执行 `pnpm db:init`，否则数据库是空的，登录会报 `no such table: users`。
> 该命令幂等：表已存在不会重建，管理员已存在不会重复创建。默认管理员 `admin / admin123`，上线前请改密。

自定义数据库位置可设环境变量 `DB_PATH`（默认为 `server/data/volunteer_credit.db`）。

详细说明见 [设计文档](docs/设计文档.md)。

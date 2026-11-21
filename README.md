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
pnpm dev        # 并行启动前后端
```

详细说明见 [设计文档](docs/设计文档.md)。

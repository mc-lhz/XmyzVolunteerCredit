import { Hono } from 'hono'
import { errorHandler } from './middleware/error'
import { authRoutes } from './routes/auth'
import { userRoutes, auditRoutes } from './routes/users'
import { memberRoutes } from './routes/members'
import { semesterRoutes } from './routes/semesters'
import { activityRoutes } from './routes/activities'
import { attendanceRoutes } from './routes/attendance'
import { creditRoutes } from './routes/credits'
import { rankingRoutes, displayRoutes } from './routes/ranking'

/**
 * Hono 应用定义，与启动方式解耦。
 * - index.ts：serve() 启动监听
 * - 测试脚本：app.request() 进程内直接调用，无需开端口
 */
export function createApp() {
  const app = new Hono()

  app.onError(errorHandler)

  app.get('/', (c) => c.json({ name: 'XMYZVolunteerCredit API', ok: true }))

  app.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }))

  app.route('/api/auth', authRoutes)
  app.route('/api/users', userRoutes)
  app.route('/api/audit-logs', auditRoutes)
  app.route('/api/members', memberRoutes)
  app.route('/api/semesters', semesterRoutes)
  app.route('/api/activities', activityRoutes)
  app.route('/api/activities/:activityId/attendance', attendanceRoutes)
  app.route('/api/credits', creditRoutes)
  app.route('/api/ranking', rankingRoutes)
  app.route('/api/display', displayRoutes)

  return app
}

export const app = createApp()
export type AppType = typeof app

import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { errorHandler } from './middleware/error'
import { authRoutes } from './routes/auth'

const app = new Hono()

app.onError(errorHandler)

app.get('/', (c) => c.json({ name: 'XMYZVolunteerCredit API', ok: true }))

app.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }))

app.route('/api/auth', authRoutes)

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port }, () => {
  console.log(`[server] listening on http://localhost:${port}`)
})

export type AppType = typeof app

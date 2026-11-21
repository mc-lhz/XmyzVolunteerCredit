import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { getDb } from './client'
import { users } from './schema'
import { ALL_PERMISSIONS } from '../constants/permissions'

const db = getDb()

const username = process.env.SEED_ADMIN_USERNAME ?? 'admin'
const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin123'

const existing = db.select().from(users).where(eq(users.username, username)).get()

if (existing) {
  console.log(`[seed] 用户 ${username} 已存在，跳过`)
} else {
  const passwordHash = bcrypt.hashSync(password, 10)
  db.insert(users)
    .values({
      username,
      passwordHash,
      realName: '超级管理员',
      permissions: ALL_PERMISSIONS,
    })
    .run()
  console.log(
    `[seed] 已创建超级管理员 ${username} / ${password}（共 ${ALL_PERMISSIONS.length} 项权限）`,
  )
  console.log('[seed] 警告：请在上线前修改默认密码！')
}

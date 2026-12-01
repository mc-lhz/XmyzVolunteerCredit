import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { createLocalDb } from './local'
import { runWithDb } from './context'
import { users } from './schema'
import { ALL_PERMISSIONS } from '../constants/permissions'

/**
 * 本地种子：创建默认超级管理员（幂等）。
 * 仅本地 Node 运行（tsx）；Cloudflare 部署请用 wrangler d1 execute 注入。
 */
async function main() {
  const db = createLocalDb()
  await runWithDb({ db, isD1: false }, async () => {
    const username = process.env.SEED_ADMIN_USERNAME ?? 'admin'
    const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin123'

    const existing = await db.select().from(users).where(eq(users.username, username)).get()

    if (existing) {
      console.log(`[seed] 用户 ${username} 已存在，跳过`)
      return
    }

    const passwordHash = bcrypt.hashSync(password, 10)
    await db
      .insert(users)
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
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

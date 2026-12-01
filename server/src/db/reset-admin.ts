import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { resolve } from 'node:path'
import { createLocalDb } from './local'
import { runWithDb } from './context'
import { users } from './schema'
import { ALL_PERMISSIONS } from '../constants/permissions'

/**
 * 强制重置默认管理员账号，用于忘记密码 / 密码 hash 不一致时恢复登录。
 * 无论 admin 是否已存在、状态如何、密码是什么，都会重置为 admin123 并启用、补全权限。
 * 只影响指定的这一个管理员账号，不动其他数据。仅本地 Node 运行。
 */
async function main() {
  const dbPath = process.env.DB_PATH ?? './data/volunteer_credit.db'
  const db = createLocalDb(dbPath)
  await runWithDb({ db, isD1: false }, async () => {
    const username = process.env.SEED_ADMIN_USERNAME ?? 'admin'
    const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin123'
    const passwordHash = bcrypt.hashSync(password, 10)

    console.log(`[reset-admin] 操作数据库: ${resolve(dbPath)}`)

    const existing = await db.select().from(users).where(eq(users.username, username)).get()

    if (existing) {
      await db
        .update(users)
        .set({ passwordHash, status: true, permissions: ALL_PERMISSIONS })
        .where(eq(users.username, username))
        .run()
      console.log(
        `[reset-admin] 已重置 ${username} 的密码为 ${password}，并启用账号、补全 ${ALL_PERMISSIONS.length} 项权限`,
      )
    } else {
      await db
        .insert(users)
        .values({
          username,
          passwordHash,
          realName: '超级管理员',
          permissions: ALL_PERMISSIONS,
          status: true,
        })
        .run()
      console.log(
        `[reset-admin] 已创建管理员 ${username} / ${password}（${ALL_PERMISSIONS.length} 项权限）`,
      )
    }

    console.log('[reset-admin] 完成，现在可以用该账号登录')
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

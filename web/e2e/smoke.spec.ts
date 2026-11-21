import { test, expect } from '@playwright/test'

/**
 * E2E 冒烟测试：覆盖核心用户流程。
 * 前置：种子管理员 admin / admin123 已存在（db:seed）。
 */

test.describe('志愿者分数服务', () => {
  test('未登录访问后台会跳转到登录页', async ({ page }) => {
    await page.goto('/members')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByText('志愿者分数服务')).toBeVisible()
  })

  test('管理员登录成功进入概览', async ({ page }) => {
    await page.goto('/login')
    await page.getByPlaceholder('用户名').fill('admin')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL(/localhost:5173\/$/)
    await expect(page.getByText('志愿者总数')).toBeVisible()
  })

  test('密码错误时停留在登录页且不写入 token', async ({ page }) => {
    await page.goto('/login')
    await page.getByPlaceholder('用户名').fill('admin')
    await page.getByPlaceholder('密码').fill('wrong-password')
    await page.getByRole('button', { name: '登录' }).click()
    // 浮动消息对时序敏感，改为验证确定的行为：仍在登录页、无 token
    await expect(page).toHaveURL(/\/login/)
    await expect(page.evaluate(() => localStorage.getItem('token'))).resolves.toBeNull()
  })

  test('公示大屏公开可访问且显示标题', async ({ page }) => {
    await page.goto('/display')
    await expect(page.getByText('志愿者积分公示榜')).toBeVisible()
  })

  test('登录后名单页可加载并显示表格', async ({ page }) => {
    await page.goto('/login')
    await page.getByPlaceholder('用户名').fill('admin')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL(/localhost:5173\/$/)

    await page.goto('/members')
    await expect(page.getByRole('heading', { name: '志愿者名单' })).toBeVisible()
    await expect(page.getByText('学号')).toBeVisible()
    await expect(page.getByRole('button', { name: '新增' })).toBeVisible()
  })
})

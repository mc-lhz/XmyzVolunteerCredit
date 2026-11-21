<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()

const menus = computed(() => [
  { path: '/', title: '概览', icon: 'DataBoard', permission: null },
  { path: '/members', title: '志愿者名单', icon: 'User', permission: 'member.read' },
  { path: '/activities', title: '活动管理', icon: 'Calendar', permission: 'activity.manage' },
  { path: '/ranking', title: '学期排名', icon: 'Trophy', permission: 'ranking.view' },
  { path: '/credits', title: '分数流水', icon: 'List', permission: 'credit.review' },
  { path: '/users', title: '用户管理', icon: 'Setting', permission: 'admin.manage' },
])

const visibleMenus = computed(() =>
  menus.value.filter((m) => !m.permission || store.hasPermission(m.permission)),
)

async function logout() {
  try {
    await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
    store.logout()
    router.push('/login')
  } catch {
    // 取消
  }
}
</script>

<template>
  <el-container class="layout">
    <el-aside width="220px" class="aside">
      <div class="logo">
        <span class="logo-mark">XMYZ</span>
        <span>志愿者分数</span>
      </div>
      <el-menu
        :default-active="router.currentRoute.value.path"
        router
        class="menu"
        background-color="#1f2937"
        text-color="#cbd5e1"
        active-text-color="#ff6b6b"
      >
        <el-menu-item v-for="m in visibleMenus" :key="m.path" :index="m.path">
          <el-icon><component :is="m.icon" /></el-icon>
          <span>{{ m.title }}</span>
        </el-menu-item>
      </el-menu>
      <div class="aside-footer">
        <el-link href="/#/display" target="_blank" :underline="false">
          <el-icon><View /></el-icon> 公示大屏
        </el-link>
      </div>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="breadcrumb">{{ router.currentRoute.value.meta.title ?? '' }}</div>
        <div class="header-right">
          <span class="user-name">{{ store.user?.realName ?? '管理员' }}</span>
          <el-button text @click="logout">退出</el-button>
        </div>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout {
  height: 100vh;
}
.aside {
  background: #1f2937;
  display: flex;
  flex-direction: column;
}
.logo {
  height: 60px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px;
  color: #fff;
  font-size: var(--text-lg);
  font-weight: 600;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.logo-mark {
  background: var(--color-primary);
  color: #fff;
  font-size: 11px;
  padding: 4px 6px;
  border-radius: var(--radius-sm);
  letter-spacing: -0.5px;
}
.menu {
  border-right: none;
  flex: 1;
}
.aside-footer {
  padding: var(--spacing-md) var(--spacing-lg);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.aside-footer a {
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.header {
  background: var(--color-card);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.breadcrumb {
  font-size: var(--text-lg);
  font-weight: 600;
}
.header-right {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
}
.user-name {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}
.main {
  background: var(--color-bg);
  padding: var(--spacing-lg);
  overflow-y: auto;
}
</style>

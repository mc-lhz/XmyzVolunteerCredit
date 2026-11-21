import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/store/user'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: '登录' },
  },
  {
    path: '/display',
    name: 'display',
    component: () => import('@/views/DisplayView.vue'),
    meta: { public: true, title: '公示大屏', fullscreen: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { title: '概览' },
      },
      {
        path: 'members',
        name: 'members',
        component: () => import('@/views/MembersView.vue'),
        meta: { title: '志愿者名单', permission: 'member.read' },
      },
      {
        path: 'activities',
        name: 'activities',
        component: () => import('@/views/ActivitiesView.vue'),
        meta: { title: '活动管理', permission: 'activity.manage' },
      },
      {
        path: 'attendance/:activityId',
        name: 'attendance',
        component: () => import('@/views/AttendanceView.vue'),
        meta: { title: '考勤点名', permission: 'attendance.record' },
      },
      {
        path: 'credits',
        name: 'credits',
        component: () => import('@/views/CreditsView.vue'),
        meta: { title: '分数流水', permission: 'credit.review' },
      },
      {
        path: 'ranking',
        name: 'ranking',
        component: () => import('@/views/RankingView.vue'),
        meta: { title: '学期排名', permission: 'ranking.view' },
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('@/views/UsersView.vue'),
        meta: { title: '用户管理', permission: 'admin.manage' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const store = useUserStore()
  document.title = `${to.meta.title ?? ''} · XMYZ 志愿者分数服务`

  if (to.meta.public) {
    if (to.name === 'login' && store.isLoggedIn) return '/'
    return true
  }

  if (!store.isLoggedIn) return { name: 'login', query: { redirect: to.fullPath } }

  if (!store.loaded) await store.loadProfile()

  const required = to.meta.permission as string | undefined
  if (required && !store.hasPermission(required)) {
    return { name: 'dashboard' }
  }
  return true
})

export default router

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api'

export const useUserStore = defineStore('user', () => {
  const user = ref<{
    id: number
    username: string
    realName: string
    permissions: string[]
  } | null>(null)
  const permissions = ref<string[]>([])
  const loaded = ref(false)

  const isLoggedIn = computed(() => !!localStorage.getItem('token'))
  const hasPermission = (code: string) => permissions.value.includes(code)

  // 快捷 getter（照搬 StudentVue 的 canManageXxx 风格）
  const canManageMember = computed(() => hasPermission('member.manage'))
  const canManageActivity = computed(() => hasPermission('activity.manage'))
  const canRecordAttendance = computed(() => hasPermission('attendance.record'))
  const canAdjustCredit = computed(() => hasPermission('credit.adjust'))
  const canViewRanking = computed(() => hasPermission('ranking.view'))
  const canManageUser = computed(() => hasPermission('admin.manage'))

  async function login(username: string, password: string) {
    const data = await authApi.login<{
      token: string
      user: { id: number; username: string; realName: string; permissions: string[] }
    }>(username, password)
    localStorage.setItem('token', data.token)
    user.value = data.user
    permissions.value = data.user.permissions ?? []
    loaded.value = true
    return data
  }

  /** 加载当前用户与权限（不缓存权限到 localStorage，保证实时生效） */
  async function loadProfile() {
    if (!isLoggedIn.value) return
    try {
      const [me, perms] = await Promise.all([
        authApi.me<{ id: number; username: string; realName: string; permissions: string[] }>(),
        authApi.permissions<string[]>(),
      ])
      user.value = me
      permissions.value = perms
      loaded.value = true
    } catch {
      // 拦截器已处理 401
    }
  }

  function logout() {
    localStorage.removeItem('token')
    user.value = null
    permissions.value = []
    loaded.value = false
  }

  return {
    user,
    permissions,
    loaded,
    isLoggedIn,
    hasPermission,
    canManageMember,
    canManageActivity,
    canRecordAttendance,
    canAdjustCredit,
    canViewRanking,
    canManageUser,
    login,
    loadProfile,
    logout,
  }
})

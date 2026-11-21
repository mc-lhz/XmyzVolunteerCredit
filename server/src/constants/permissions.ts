/**
 * 权限码清单（细粒度，参照 StudentVue 风格：模块.动作）
 * 直接存进 users.permissions 数组，无角色层。
 */
export const PERMISSIONS = {
  MEMBER_READ: 'member.read',
  MEMBER_MANAGE: 'member.manage',
  MEMBER_IMPORT: 'member.import',
  SEMESTER_MANAGE: 'semester.manage',
  ACTIVITY_MANAGE: 'activity.manage',
  ATTENDANCE_RECORD: 'attendance.record',
  ATTENDANCE_IMPORT: 'attendance.import',
  CREDIT_ADJUST: 'credit.adjust',
  CREDIT_REVIEW: 'credit.review',
  RANKING_VIEW: 'ranking.view',
  RANKING_PUBLISH: 'ranking.publish',
  DISPLAY_MANAGE: 'display.manage',
  ADMIN_MANAGE: 'admin.manage',
  PERMISSION_MANAGE: 'permission.manage',
} as const

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

/** 超级管理员拥有全部权限码 */
export const ALL_PERMISSIONS: PermissionCode[] = Object.values(PERMISSIONS)

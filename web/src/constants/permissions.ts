/** 权限码清单（与 server/src/constants/permissions.ts 保持一致） */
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

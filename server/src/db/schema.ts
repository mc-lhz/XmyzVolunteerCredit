import { sql } from 'drizzle-orm'
import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

/* ==================== 权限体系（1 张表，无角色层） ==================== */

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  realName: text('real_name').notNull(),
  // 权限码数组直接存 JSON，无角色层
  permissions: text('permissions', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  status: integer('status', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

/* ==================== 业务表（6 张） ==================== */

export const members = sqliteTable(
  'members',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    studentNo: text('student_no').notNull().unique(),
    className: text('class_name'),
    grade: text('grade'),
    phone: text('phone'),
    status: integer('status', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    nameIdx: index('members_name_idx').on(t.name),
    gradeIdx: index('members_grade_idx').on(t.grade),
  }),
)

export const semesters = sqliteTable('semesters', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  startDate: text('start_date'),
  endDate: text('end_date'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
})

export const activities = sqliteTable(
  'activities',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    semesterId: integer('semester_id')
      .notNull()
      .references(() => semesters.id),
    name: text('name').notNull(),
    type: text('type'),
    credit: integer('credit').notNull().default(0),
    activityDate: text('activity_date'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    semesterIdx: index('activities_semester_idx').on(t.semesterId),
  }),
)

export const attendance = sqliteTable(
  'attendance',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    activityId: integer('activity_id')
      .notNull()
      .references(() => activities.id),
    memberId: integer('member_id')
      .notNull()
      .references(() => members.id),
    // 到 / 缺 / 假：present | absent | leave
    status: text('status').notNull().default('present'),
    recordedBy: integer('recorded_by').references(() => users.id),
    recordedAt: integer('recorded_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    // 同一活动同一人只能有一条考勤，防重复加分
    uniq: uniqueIndex('attendance_activity_member_uniq').on(
      t.activityId,
      t.memberId,
    ),
    memberIdx: index('attendance_member_idx').on(t.memberId),
  }),
)

export const creditRecords = sqliteTable(
  'credit_records',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    memberId: integer('member_id')
      .notNull()
      .references(() => members.id),
    semesterId: integer('semester_id')
      .notNull()
      .references(() => semesters.id),
    activityId: integer('activity_id').references(() => activities.id),
    // 可正可负：正为加分，负为扣分
    delta: integer('delta').notNull(),
    reason: text('reason').notNull(),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    // 排名按学期汇总，这个复合索引是关键
    semesterMemberIdx: index('credit_semester_member_idx').on(
      t.semesterId,
      t.memberId,
    ),
    memberIdx: index('credit_member_idx').on(t.memberId),
  }),
)

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').references(() => users.id),
    action: text('action').notNull(),
    target: text('target'),
    detail: text('detail', { mode: 'json' }).$type<Record<string, unknown>>(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    createdAtIdx: index('audit_created_at_idx').on(t.createdAt),
  }),
)

/* ==================== 类型推导 ==================== */

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Member = typeof members.$inferSelect
export type NewMember = typeof members.$inferInsert
export type Semester = typeof semesters.$inferSelect
export type Activity = typeof activities.$inferSelect
export type Attendance = typeof attendance.$inferSelect
export type CreditRecord = typeof creditRecords.$inferSelect
export type AuditLog = typeof auditLogs.$inferSelect

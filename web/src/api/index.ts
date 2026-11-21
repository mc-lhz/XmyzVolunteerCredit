import request from './request'

/* 认证 */
export const authApi = {
  login: <T = unknown>(username: string, password: string) =>
    request.post<T>('/auth/login', { username, password }),
  me: <T = unknown>() => request.get<T>('/auth/me'),
  permissions: <T = unknown>() => request.get<T>('/auth/permissions'),
}

/* 成员 */
export const memberApi = {
  list: <T = unknown>(params: { page?: number; pageSize?: number; keyword?: string }) =>
    request.get<T>('/members', { params }),
  create: <T = unknown>(data: unknown) => request.post<T>('/members', data),
  update: <T = unknown>(id: number, data: unknown) => request.put<T>(`/members/${id}`, data),
  remove: <T = unknown>(id: number) => request.delete<T>(`/members/${id}`),
  import: <T = unknown>(file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request.post<T>('/members/import', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

/* 学期 */
export const semesterApi = {
  list: <T = unknown>() => request.get<T>('/semesters'),
  create: <T = unknown>(data: unknown) => request.post<T>('/semesters', data),
  activate: <T = unknown>(id: number) => request.put<T>(`/semesters/${id}/activate`),
  remove: <T = unknown>(id: number) => request.delete<T>(`/semesters/${id}`),
}

/* 活动 */
export const activityApi = {
  list: <T = unknown>(semesterId?: number) => request.get<T>('/activities', { params: { semesterId } }),
  create: <T = unknown>(data: unknown) => request.post<T>('/activities', data),
  update: <T = unknown>(id: number, data: unknown) => request.put<T>(`/activities/${id}`, data),
  remove: <T = unknown>(id: number) => request.delete<T>(`/activities/${id}`),
}

/* 考勤 */
export const attendanceApi = {
  list: <T = unknown>(activityId: number) => request.get<T>(`/activities/${activityId}/attendance`),
  record: <T = unknown>(activityId: number, records: unknown[]) =>
    request.post<T>(`/activities/${activityId}/attendance`, { records }),
  import: <T = unknown>(activityId: number, file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request.post<T>(`/activities/${activityId}/attendance/import`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

/* 分数 */
export const creditApi = {
  records: <T = unknown>(params: { memberId?: number; semesterId?: number }) =>
    request.get<T>('/credits/records', { params }),
  adjust: <T = unknown>(data: unknown) => request.post<T>('/credits/adjust', data),
  revoke: <T = unknown>(id: number) => request.delete<T>(`/credits/records/${id}`),
}

/* 排名 / 大屏 */
export const rankingApi = {
  list: <T = unknown>(semesterId?: number) => request.get<T>('/ranking', { params: { semesterId } }),
  display: <T = unknown>(top?: number) => request.get<T>('/display/ranking', { params: { top } }),
}

/* 用户管理 */
export const userApi = {
  list: <T = unknown>() => request.get<T>('/users'),
  create: <T = unknown>(data: unknown) => request.post<T>('/users', data),
  update: <T = unknown>(id: number, data: unknown) => request.put<T>(`/users/${id}`, data),
  permissions: <T = unknown>(id: number, permissions: string[]) =>
    request.put<T>(`/users/${id}/permissions`, { permissions }),
  remove: <T = unknown>(id: number) => request.delete<T>(`/users/${id}`),
  auditLogs: <T = unknown>(limit?: number) => request.get<T>('/audit-logs', { params: { limit } }),
}

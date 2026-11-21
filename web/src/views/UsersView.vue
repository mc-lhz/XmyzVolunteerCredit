<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { userApi } from '@/api'
import { PERMISSIONS } from '@/constants/permissions'

interface User {
  id: number
  username: string
  realName: string
  permissions: string[]
  status: boolean
}
interface AuditLog {
  id: number
  userId: number | null
  action: string
  target: string | null
  createdAt: string
}

const activeTab = ref('users')
const users = ref<User[]>([])
const logs = ref<AuditLog[]>([])
const loading = ref(false)

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ username: '', password: '', realName: '', permissions: [] as string[] })

const permissionOptions = Object.entries(PERMISSIONS).map(([key, value]) => ({
  label: `${value}`,
  value,
}))

async function loadUsers() {
  loading.value = true
  try {
    users.value = await userApi.list<User[]>()
  } finally {
    loading.value = false
  }
}

async function loadLogs() {
  logs.value = await userApi.auditLogs<AuditLog[]>(100)
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { username: '', password: '', realName: '', permissions: [] })
  dialogVisible.value = true
}

function openEdit(row: User) {
  editingId.value = row.id
  Object.assign(form, {
    username: row.username,
    password: '',
    realName: row.realName,
    permissions: [...row.permissions],
  })
  dialogVisible.value = true
}

async function save() {
  if (editingId.value) {
    await userApi.permissions(editingId.value, form.permissions)
    await userApi.update(editingId.value, { realName: form.realName })
    ElMessage.success('已更新')
  } else {
    await userApi.create({
      username: form.username,
      password: form.password,
      realName: form.realName,
      permissions: form.permissions,
    })
    ElMessage.success('已创建')
  }
  dialogVisible.value = false
  loadUsers()
}

async function remove(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该用户？', '提示', { type: 'warning' })
    await userApi.remove(id)
    ElMessage.success('已删除')
    loadUsers()
  } catch {
    // 取消
  }
}

function handleTabChange() {
  if (activeTab.value === 'logs') loadLogs()
}

onMounted(loadUsers)
</script>

<template>
  <div>
    <h2 class="page-title">用户管理</h2>
    <div class="page-card">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="用户" name="users">
          <div class="toolbar">
            <div class="spacer" />
            <el-button type="success" @click="openCreate">新建用户</el-button>
          </div>
          <el-table :data="users" v-loading="loading" stripe style="width: 100%">
            <el-table-column prop="username" label="用户名" width="140" />
            <el-table-column prop="realName" label="姓名" width="120" />
            <el-table-column label="权限码">
              <template #default="{ row }">
                <el-tag v-for="p in row.permissions" :key="p" size="small" class="perm-tag">{{ p }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="row.status ? 'success' : 'info'" size="small">
                  {{ row.status ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140">
              <template #default="{ row }">
                <el-button link type="primary" @click="openEdit(row)">权限</el-button>
                <el-button link type="danger" @click="remove(row.id)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="操作日志" name="logs">
          <el-table :data="logs" stripe style="width: 100%">
            <el-table-column prop="action" label="操作" width="180" />
            <el-table-column prop="target" label="对象" />
            <el-table-column prop="userId" label="操作人ID" width="110" />
            <el-table-column prop="createdAt" label="时间" width="180">
              <template #default="{ row }">{{ new Date(row.createdAt).toLocaleString() }}</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑权限' : '新建用户'" width="560px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="用户名">
          <el-input v-model="form.username" :disabled="!!editingId" />
        </el-form-item>
        <el-form-item v-if="!editingId" label="密码">
          <el-input v-model="form.password" type="password" />
        </el-form-item>
        <el-form-item label="姓名"><el-input v-model="form.realName" /></el-form-item>
        <el-form-item label="权限码">
          <el-checkbox-group v-model="form.permissions" class="perm-grid">
            <el-checkbox v-for="opt in permissionOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  margin-bottom: var(--spacing-md);
}
.spacer { flex: 1; }
.perm-tag { margin: 2px; }
.perm-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
}
</style>

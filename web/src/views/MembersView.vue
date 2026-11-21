<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { memberApi } from '@/api'
import { useUserStore } from '@/store/user'

interface Member {
  id: number
  name: string
  studentNo: string
  className: string | null
  grade: string | null
  phone: string | null
  status: boolean
}

const store = useUserStore()
const list = ref<Member[]>([])
const total = ref(0)
const loading = ref(false)
const keyword = ref('')
const query = reactive({ page: 1, pageSize: 20 })

const dialogVisible = ref(false)
const editing = ref<number | null>(null)
const form = reactive({ name: '', studentNo: '', className: '', grade: '', phone: '' })

async function load() {
  loading.value = true
  try {
    const data = await memberApi.list<{ list: Member[]; total: number }>({
      ...query,
      keyword: keyword.value,
    })
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  Object.assign(form, { name: '', studentNo: '', className: '', grade: '', phone: '' })
  dialogVisible.value = true
}

function openEdit(row: Member) {
  editing.value = row.id
  Object.assign(form, {
    name: row.name,
    studentNo: row.studentNo,
    className: row.className ?? '',
    grade: row.grade ?? '',
    phone: row.phone ?? '',
  })
  dialogVisible.value = true
}

async function save() {
  const payload = { ...form }
  if (editing.value) {
    await memberApi.update(editing.value, payload)
    ElMessage.success('已更新')
  } else {
    await memberApi.create(payload)
    ElMessage.success('已添加')
  }
  dialogVisible.value = false
  load()
}

async function remove(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该志愿者？', '提示', { type: 'warning' })
    await memberApi.remove(id)
    ElMessage.success('已删除')
    load()
  } catch {
    // 取消
  }
}

const uploadRef = ref()
async function handleImport(file: File) {
  try {
    const res = await memberApi.import<{ created: number; skipped: number }>(file)
    ElMessage.success(`导入成功：新增 ${res.created}，跳过 ${res.skipped}`)
    load()
  } catch {
    // 拦截器已提示
  }
  return false
}

onMounted(load)
</script>

<template>
  <div>
    <h2 class="page-title">志愿者名单</h2>
    <div class="page-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          placeholder="搜索姓名/学号"
          clearable
          style="width: 240px"
          @keyup.enter="load"
          @clear="load"
        />
        <el-button type="primary" @click="load">搜索</el-button>
        <div class="spacer" />
        <el-upload
          v-if="store.hasPermission('member.import')"
          ref="uploadRef"
          :auto-upload="false"
          :show-file-list="false"
          :on-change="(f: any) => handleImport(f.raw)"
          accept=".xlsx,.xls"
        >
          <el-button>导入 Excel</el-button>
        </el-upload>
        <el-button v-if="store.canManageMember" type="success" @click="openCreate">
          新增
        </el-button>
      </div>

      <el-table :data="list" v-loading="loading" stripe style="width: 100%">
        <el-table-column prop="studentNo" label="学号" width="130" />
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column prop="className" label="班级" />
        <el-table-column prop="grade" label="年级" />
        <el-table-column prop="phone" label="电话" />
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" size="small">
              {{ row.status ? '正常' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" v-if="store.canManageMember">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        class="pagination"
        @current-change="load"
      />
    </div>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑志愿者' : '新增志愿者'" width="500px">
      <el-form :model="form" label-width="70px">
        <el-form-item label="姓名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="学号"><el-input v-model="form.studentNo" /></el-form-item>
        <el-form-item label="班级"><el-input v-model="form.className" /></el-form-item>
        <el-form-item label="年级"><el-input v-model="form.grade" /></el-form-item>
        <el-form-item label="电话"><el-input v-model="form.phone" /></el-form-item>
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
  gap: var(--spacing-sm);
  align-items: center;
  margin-bottom: var(--spacing-md);
}
.spacer {
  flex: 1;
}
.pagination {
  margin-top: var(--spacing-md);
  justify-content: flex-end;
}
</style>

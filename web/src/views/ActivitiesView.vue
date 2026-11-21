<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { activityApi, semesterApi } from '@/api'
import { useUserStore } from '@/store/user'

interface Activity {
  id: number
  semesterId: number
  name: string
  type: string | null
  credit: number
  activityDate: string | null
}
interface Semester {
  id: number
  name: string
  isActive: boolean
}

const router = useRouter()
const store = useUserStore()
const activities = ref<Activity[]>([])
const semesters = ref<Semester[]>([])
const selectedSemester = ref<number | undefined>(undefined)
const loading = ref(false)

const dialogVisible = ref(false)
const form = reactive({ semesterId: 0, name: '', type: '', credit: 3, activityDate: '' })

const semesterName = (id: number) =>
  semesters.value.find((s) => s.id === id)?.name ?? '-'

async function loadSemesters() {
  semesters.value = await semesterApi.list<Semester[]>()
  const active = semesters.value.find((s) => s.isActive)
  selectedSemester.value = active?.id ?? semesters.value[0]?.id
}

async function load() {
  loading.value = true
  try {
    activities.value = await activityApi.list<Activity[]>(selectedSemester.value)
  } finally {
    loading.value = false
  }
}

function openCreate() {
  form.semesterId = selectedSemester.value ?? semesters.value[0]?.id ?? 0
  form.name = ''
  form.type = ''
  form.credit = 3
  form.activityDate = ''
  dialogVisible.value = true
}

async function save() {
  await activityApi.create({ ...form, credit: Number(form.credit) })
  ElMessage.success('活动已创建')
  dialogVisible.value = false
  load()
}

async function remove(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该活动？', '提示', { type: 'warning' })
    await activityApi.remove(id)
    ElMessage.success('已删除')
    load()
  } catch {
    // 取消
  }
}

function goAttendance(row: Activity) {
  router.push(`/attendance/${row.id}`)
}

// 学期激活切换
async function setActive(s: Semester) {
  if (s.isActive) return
  await semesterApi.activate(s.id)
  ElMessage.success(`已切换到 ${s.name}`)
  await loadSemesters()
  selectedSemester.value = s.id
  load()
}

onMounted(async () => {
  await loadSemesters()
  load()
})
</script>

<template>
  <div>
    <h2 class="page-title">活动管理</h2>
    <div class="page-card">
      <div class="toolbar">
        <span>学期：</span>
        <el-select
          v-model="selectedSemester"
          placeholder="选择学期"
          style="width: 200px"
          @change="load"
        >
          <el-option
            v-for="s in semesters"
            :key="s.id"
            :label="s.name + (s.isActive ? '（当前）' : '')"
            :value="s.id"
          />
        </el-select>
        <el-button
          v-if="store.hasPermission('semester.manage')"
          v-for="s in semesters.filter(x => !x.isActive)"
          :key="'act-' + s.id"
          link
          type="primary"
          @click="setActive(s)"
        >
          激活{{ s.name }}
        </el-button>
        <div class="spacer" />
        <el-button v-if="store.canManageActivity" type="success" @click="openCreate">
          新建活动
        </el-button>
      </div>

      <el-table :data="activities" v-loading="loading" stripe style="width: 100%">
        <el-table-column prop="name" label="活动名称" />
        <el-table-column prop="type" label="类型" width="120" />
        <el-table-column prop="credit" label="分值" width="100">
          <template #default="{ row }">
            <el-tag type="success">+{{ row.credit }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="activityDate" label="日期" width="130" />
        <el-table-column label="操作" width="200" v-if="store.canManageActivity || store.canRecordAttendance">
          <template #default="{ row }">
            <el-button v-if="store.canRecordAttendance" link type="primary" @click="goAttendance(row)">
              考勤
            </el-button>
            <el-button v-if="store.canManageActivity" link type="danger" @click="remove(row.id)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!activities.length && !loading" description="该学期暂无活动" />
    </div>

    <el-dialog v-model="dialogVisible" title="新建活动" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="学期">
          <el-select v-model="form.semesterId" style="width: 100%">
            <el-option v-for="s in semesters" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="活动名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="类型"><el-input v-model="form.type" placeholder="如：常规/大型/培训" /></el-form-item>
        <el-form-item label="分值"><el-input-number v-model="form.credit" :min="0" /></el-form-item>
        <el-form-item label="日期"><el-input v-model="form.activityDate" placeholder="2025-10-01" /></el-form-item>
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
  flex-wrap: wrap;
}
.spacer {
  flex: 1;
}
</style>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { attendanceApi, memberApi } from '@/api'

interface Member {
  id: number
  name: string
  studentNo: string
  className: string | null
}

const route = useRoute()
const activityId = Number(route.params.activityId)

const activityInfo = ref<{ activityName: string; credit: number }>({ activityName: '', credit: 0 })
const members = ref<Member[]>([])
const recorded = ref<Map<number, string>>(new Map()) // memberId -> status
const loading = ref(false)
const submitting = ref(false)

async function load() {
  loading.value = true
  try {
    const [att, mem] = await Promise.all([
      attendanceApi.list<{ activityName: string; credit: number; list: { memberId: number; status: string }[] }>(activityId),
      memberApi.list<{ list: Member[] }>({ page: 1, pageSize: 500 }),
    ])
    activityInfo.value = { activityName: att.activityName, credit: att.credit }
    members.value = mem.list
    recorded.value = new Map(att.list.map((r) => [r.memberId, r.status]))
  } finally {
    loading.value = false
  }
}

function statusOf(id: number): string {
  return recorded.value.get(id) ?? 'present'
}

function setStatus(id: number, status: string) {
  recorded.value.set(id, status)
}

async function submit() {
  const records = members.value.map((m) => ({ memberId: m.id, status: statusOf(m.id) }))
  submitting.value = true
  try {
    const res = await attendanceApi.record<{ created: number; credited: number }>(activityId, records)
    ElMessage.success(`考勤完成：新增 ${res.created} 条，加分 ${res.credited} 人`)
    await load()
  } finally {
    submitting.value = false
  }
}

async function handleImport(file: File) {
  try {
    const res = await attendanceApi.import<{ created: number; credited: number }>(activityId, file)
    ElMessage.success(`导入完成：新增 ${res.created} 条，加分 ${res.credited} 人`)
    await load()
  } catch {
    // 拦截器已提示
  }
  return false
}

onMounted(load)
</script>

<template>
  <div v-loading="loading">
    <h2 class="page-title">考勤点名 · {{ activityInfo.activityName }}</h2>
    <div class="page-card">
      <el-alert
        :title="`本次活动出勤 +${activityInfo.credit} 分；标记「到」自动加分，重复提交不会重复加分`"
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 16px"
      />
      <div class="toolbar">
        <el-upload
          :auto-upload="false"
          :show-file-list="false"
          :on-change="(f: any) => handleImport(f.raw)"
          accept=".xlsx,.xls"
        >
          <el-button>导入考勤表</el-button>
        </el-upload>
        <div class="spacer" />
        <el-button type="primary" :loading="submitting" @click="submit">提交考勤</el-button>
      </div>

      <el-table :data="members" stripe style="width: 100%">
        <el-table-column prop="studentNo" label="学号" width="130" />
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column prop="className" label="班级" />
        <el-table-column label="出勤状态" width="220">
          <template #default="{ row }">
            <el-radio-group
              :model-value="statusOf(row.id)"
              @change="(v: string) => setStatus(row.id, v)"
            >
              <el-radio-button value="present">到</el-radio-button>
              <el-radio-button value="absent">缺</el-radio-button>
              <el-radio-button value="leave">假</el-radio-button>
            </el-radio-group>
          </template>
        </el-table-column>
        <el-table-column label="已记录" width="100">
          <template #default="{ row }">
            <el-tag v-if="recorded.has(row.id)" type="success" size="small">已存</el-tag>
            <el-tag v-else type="info" size="small">未存</el-tag>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!members.length && !loading" description="暂无志愿者名单，请先导入名单" />
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: var(--spacing-md);
}
.spacer {
  flex: 1;
}
</style>

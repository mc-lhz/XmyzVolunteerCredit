<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { creditApi, memberApi, semesterApi } from '@/api'
import { useUserStore } from '@/store/user'

interface Record {
  id: number
  memberId: number
  memberName: string
  studentNo: string
  semesterId: number
  delta: number
  reason: string
  createdAt: string
}
interface Member { id: number; name: string; studentNo: string }
interface Semester { id: number; name: string; isActive: boolean }

const store = useUserStore()
const records = ref<Record[]>([])
const members = ref<Member[]>([])
const semesters = ref<Semester[]>([])
const loading = ref(false)
const filter = reactive({ memberId: undefined as number | undefined, semesterId: undefined as number | undefined })

const dialogVisible = ref(false)
const form = reactive({ memberId: 0, semesterId: 0, delta: 1, reason: '' })

async function loadMeta() {
  const [mem, sem] = await Promise.all([
    memberApi.list<{ list: Member[] }>({ page: 1, pageSize: 500 }),
    semesterApi.list<Semester[]>(),
  ])
  members.value = mem.list
  semesters.value = sem
  const active = sem.find((s) => s.isActive)
  filter.semesterId = active?.id
}

async function load() {
  loading.value = true
  try {
    records.value = await creditApi.records<Record[]>({
      memberId: filter.memberId,
      semesterId: filter.semesterId,
    })
  } finally {
    loading.value = false
  }
}

function openAdjust() {
  form.memberId = members.value[0]?.id ?? 0
  form.semesterId = filter.semesterId ?? semesters.value[0]?.id ?? 0
  form.delta = 1
  form.reason = ''
  dialogVisible.value = true
}

async function save() {
  await creditApi.adjust({ ...form })
  ElMessage.success('已记录')
  dialogVisible.value = false
  load()
}

async function revoke(id: number) {
  try {
    await ElMessageBox.confirm('确认撤销这笔流水？', '提示', { type: 'warning' })
    await creditApi.revoke(id)
    ElMessage.success('已撤销')
    load()
  } catch {
    // 取消
  }
}

onMounted(async () => { await loadMeta(); load() })
</script>

<template>
  <div>
    <h2 class="page-title">分数流水</h2>
    <div class="page-card">
      <div class="toolbar">
        <el-select v-model="filter.memberId" placeholder="全部成员" clearable style="width: 160px" @change="load">
          <el-option v-for="m in members" :key="m.id" :label="`${m.name} (${m.studentNo})`" :value="m.id" />
        </el-select>
        <el-select v-model="filter.semesterId" placeholder="全部学期" clearable style="width: 180px" @change="load">
          <el-option v-for="s in semesters" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
        <div class="spacer" />
        <el-button v-if="store.canAdjustCredit" type="success" @click="openAdjust">手动加减分</el-button>
      </div>

      <el-table :data="records" v-loading="loading" stripe style="width: 100%">
        <el-table-column prop="memberName" label="姓名" width="110" />
        <el-table-column prop="studentNo" label="学号" width="130" />
        <el-table-column prop="delta" label="分值" width="90">
          <template #default="{ row }">
            <span :class="row.delta > 0 ? 'plus' : 'minus'">
              {{ row.delta > 0 ? '+' : '' }}{{ row.delta }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="原因" />
        <el-table-column prop="createdAt" label="时间" width="180">
          <template #default="{ row }">{{ new Date(row.createdAt).toLocaleString() }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" v-if="store.canAdjustCredit">
          <template #default="{ row }">
            <el-button link type="danger" @click="revoke(row.id)">撤销</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!records.length && !loading" description="暂无流水记录" />
    </div>

    <el-dialog v-model="dialogVisible" title="手动加减分" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="成员">
          <el-select v-model="form.memberId" style="width: 100%">
            <el-option v-for="m in members" :key="m.id" :label="`${m.name} (${m.studentNo})`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学期">
          <el-select v-model="form.semesterId" style="width: 100%">
            <el-option v-for="s in semesters" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="分值"><el-input-number v-model="form.delta" :min="-100" :max="100" /></el-form-item>
        <el-form-item label="原因"><el-input v-model="form.reason" placeholder="必须填写，记入流水" /></el-form-item>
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
.spacer { flex: 1; }
.plus { color: var(--color-success); font-weight: 600; }
.minus { color: var(--color-error); font-weight: 600; }
</style>

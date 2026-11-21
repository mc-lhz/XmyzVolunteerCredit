<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { rankingApi, semesterApi } from '@/api'

interface Row {
  rank: number
  name: string
  studentNo: string
  className: string | null
  total: number
}
interface Semester { id: number; name: string; isActive: boolean }

const semesters = ref<Semester[]>([])
const selected = ref<number | undefined>(undefined)
const list = ref<Row[]>([])
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await rankingApi.list<{ list: Row[] }>(selected.value)
    list.value = data.list
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  semesters.value = await semesterApi.list<Semester[]>()
  selected.value = semesters.value.find((s) => s.isActive)?.id ?? semesters.value[0]?.id
  load()
})
</script>

<template>
  <div>
    <h2 class="page-title">学期排名</h2>
    <div class="page-card">
      <div class="toolbar">
        <el-select v-model="selected" placeholder="选择学期" style="width: 200px" @change="load">
          <el-option v-for="s in semesters" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
        <div class="spacer" />
        <el-link href="/#/display" target="_blank" type="primary">查看公示大屏 →</el-link>
      </div>

      <el-table :data="list" v-loading="loading" stripe style="width: 100%">
        <el-table-column label="排名" width="90">
          <template #default="{ row }">
            <span class="rank-badge" :class="{ first: row.rank === 1, second: row.rank === 2, third: row.rank === 3 }">
              {{ row.rank }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="姓名" width="130" />
        <el-table-column prop="studentNo" label="学号" width="140" />
        <el-table-column prop="className" label="班级" />
        <el-table-column prop="total" label="总分" width="120">
          <template #default="{ row }">
            <strong class="total">{{ row.total }}</strong>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!list.length && !loading" description="该学期暂无排名数据" />
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: var(--spacing-md);
}
.spacer { flex: 1; }
.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  background: var(--color-border);
  font-weight: 600;
}
.rank-badge.first { background: #f59e0b; color: #fff; }
.rank-badge.second { background: #94a3b8; color: #fff; }
.rank-badge.third { background: #d97706; color: #fff; }
.total { color: var(--color-primary); font-size: var(--text-lg); }
</style>

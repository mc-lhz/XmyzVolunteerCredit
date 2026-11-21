<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { memberApi, semesterApi, activityApi, rankingApi } from '@/api'

const stats = ref({ members: 0, semesters: 0, activities: 0, topScore: 0 })
const currentSemester = ref('')
const topList = ref<{ rank: number; name: string; total: number }[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    const [members, semesters, activities, display] = await Promise.all([
      memberApi.list<{ total: number }>({ page: 1, pageSize: 1 }),
      semesterApi.list<{ id: number; name: string; isActive: boolean }[]>(),
      activityApi.list<unknown[]>(),
      rankingApi.display<{ semesterName: string; list: { rank: number; name: string; total: number }[] }>(5),
    ])
    const active = semesters.find((s) => s.isActive) ?? semesters[semesters.length - 1]
    stats.value = {
      members: members.total ?? 0,
      semesters: semesters.length,
      activities: activities.length ?? 0,
      topScore: display.list?.[0]?.total ?? 0,
    }
    currentSemester.value = active?.name ?? display.semesterName ?? '暂无'
    topList.value = display.list ?? []
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-loading="loading">
    <h2 class="page-title">概览</h2>
    <el-row :gutter="16">
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-label">志愿者总数</div>
          <div class="stat-value">{{ stats.members }}</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-label">活动总数</div>
          <div class="stat-value">{{ stats.activities }}</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-label">学期数</div>
          <div class="stat-value">{{ stats.semesters }}</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-label">最高积分</div>
          <div class="stat-value accent">{{ stats.topScore }}</div>
        </div>
      </el-col>
    </el-row>

    <div class="page-card section">
      <div class="section-header">
        <h3>当前学期：{{ currentSemester }}</h3>
        <el-link href="/#/display" target="_blank" type="primary">查看公示大屏 →</el-link>
      </div>
      <el-empty v-if="!topList.length" description="暂无排名数据" />
      <div v-else class="top-list">
        <div v-for="row in topList" :key="row.rank" class="top-row">
          <span class="rank" :class="{ 'rank-1': row.rank === 1 }">{{ row.rank }}</span>
          <span class="name">{{ row.name }}</span>
          <span class="score">{{ row.total }} 分</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-card {
  background: var(--color-card);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: var(--spacing-lg);
}
.stat-label {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}
.stat-value {
  font-size: var(--text-3xl);
  font-weight: 700;
  margin-top: var(--spacing-sm);
  color: var(--color-primary);
}
.stat-value.accent {
  color: var(--color-accent);
}
.section {
  margin-top: var(--spacing-lg);
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--spacing-md);
}
.section-header h3 {
  margin: 0;
}
.top-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}
.top-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-sm) var(--spacing-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
}
.rank {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  background: var(--color-border);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: var(--text-sm);
}
.rank-1 {
  background: var(--color-accent);
  color: #fff;
}
.name {
  flex: 1;
}
.score {
  font-weight: 600;
  color: var(--color-primary);
}
</style>

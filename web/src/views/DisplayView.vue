<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { rankingApi } from '@/api'

interface Row {
  rank: number
  name: string
  className: string | null
  total: number
}

const semesterName = ref('')
const list = ref<Row[]>([])
const updatedAt = ref('')
const loading = ref(true)
let timer: number | undefined

async function load() {
  try {
    const data = await rankingApi.display<{
      semesterName: string
      list: Row[]
      updatedAt: string
    }>(20)
    semesterName.value = data.semesterName
    list.value = data.list
    updatedAt.value = data.updatedAt
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  // 每 30 秒自动刷新
  timer = window.setInterval(load, 30_000)
})

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})

function mask(name: string) {
  if (name.length <= 1) return name
  return name[0] + '*'.repeat(name.length - 1)
}
</script>

<template>
  <div class="screen">
    <div class="glow glow-a"></div>
    <div class="glow glow-b"></div>

    <header class="screen-header">
      <div class="title-wrap">
        <span class="emblem">XMYZ</span>
        <div>
          <h1>志愿者积分公示榜</h1>
          <p>{{ semesterName || '加载中…' }}</p>
        </div>
      </div>
      <div class="clock">
        <span class="dot"></span>
        数据每 30 秒刷新 · {{ updatedAt ? new Date(updatedAt).toLocaleTimeString() : '--:--:--' }}
      </div>
    </header>

    <div v-if="loading" class="loading">榜单加载中…</div>
    <div v-else-if="!list.length" class="loading">暂无数据</div>

    <div v-else class="board">
      <!-- 前三名领奖台 -->
      <div class="podium">
        <div v-for="place in [2, 1, 3]" :key="place" class="podium-slot" :class="`place-${place}`">
          <template v-if="list.find((r) => r.rank === place)">
            <div class="medal">{{ place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉' }}</div>
            <div class="podium-name">{{ mask(list.find((r) => r.rank === place)!.name) }}</div>
            <div class="podium-score">{{ list.find((r) => r.rank === place)!.total }}</div>
            <div class="podium-bar"></div>
          </template>
        </div>
      </div>

      <!-- 完整榜单 -->
      <div class="list-panel">
        <div class="list-header">
          <span>排名</span><span>志愿者</span><span>班级</span><span>积分</span>
        </div>
        <transition-group name="slide" tag="div" class="list-body">
          <div v-for="row in list" :key="row.rank" class="list-row">
            <span class="r" :class="{ top: row.rank <= 3 }">{{ row.rank }}</span>
            <span class="n">{{ mask(row.name) }}</span>
            <span class="c">{{ row.className ?? '-' }}</span>
            <span class="s">{{ row.total }}</span>
          </div>
        </transition-group>
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen {
  position: relative;
  min-height: 100vh;
  background: linear-gradient(160deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  color: #fff;
  padding: var(--spacing-xl) var(--spacing-2xl);
  overflow: hidden;
}
.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  opacity: 0.25;
  pointer-events: none;
}
.glow-a {
  width: 400px;
  height: 400px;
  background: var(--color-primary);
  top: -100px;
  left: -100px;
}
.glow-b {
  width: 500px;
  height: 500px;
  background: var(--color-secondary);
  bottom: -150px;
  right: -100px;
}
.screen-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--spacing-lg);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  margin-bottom: var(--spacing-xl);
}
.title-wrap {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
}
.emblem {
  width: 56px;
  height: 56px;
  background: var(--color-primary);
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
}
.title-wrap h1 {
  margin: 0;
  font-size: 32px;
  letter-spacing: 2px;
}
.title-wrap p {
  margin: 4px 0 0;
  color: #94a3b8;
  font-size: var(--text-base);
}
.clock {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #94a3b8;
  font-size: var(--text-sm);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-success);
  box-shadow: 0 0 8px var(--color-success);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
.loading {
  text-align: center;
  padding: 80px;
  color: #94a3b8;
  font-size: var(--text-xl);
}
.board {
  position: relative;
  display: grid;
  grid-template-columns: 40% 1fr;
  gap: var(--spacing-xl);
}
.podium {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: var(--spacing-md);
  min-height: 360px;
}
.podium-slot {
  flex: 1;
  max-width: 130px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.medal { font-size: 36px; }
.podium-name {
  margin: 8px 0;
  font-size: var(--text-lg);
  font-weight: 600;
}
.podium-score {
  font-size: 28px;
  font-weight: 700;
  color: var(--color-accent);
  margin-bottom: 12px;
}
.podium-bar {
  width: 100%;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0.05));
}
.place-1 { order: 2; }
.place-1 .podium-bar { height: 180px; background: linear-gradient(180deg, #f59e0b, rgba(245,158,11,0.3)); }
.place-2 { order: 1; }
.place-2 .podium-bar { height: 130px; }
.place-3 { order: 3; }
.place-3 .podium-bar { height: 100px; }
.list-panel {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: var(--radius-lg);
  padding: var(--spacing-md);
  overflow: hidden;
}
.list-header, .list-row {
  display: grid;
  grid-template-columns: 60px 1fr 1fr 80px;
  align-items: center;
  padding: 10px var(--spacing-sm);
}
.list-header {
  color: #94a3b8;
  font-size: var(--text-sm);
  border-bottom: 1px solid rgba(255,255,255,0.1);
  margin-bottom: 4px;
}
.list-row {
  border-radius: var(--radius-sm);
}
.list-row:nth-child(odd) {
  background: rgba(255, 255, 255, 0.03);
}
.list-row .r { color: #94a3b8; font-weight: 600; }
.list-row .r.top { color: var(--color-accent); }
.list-row .n { font-weight: 600; }
.list-row .c { color: #94a3b8; }
.list-row .s { color: var(--color-primary-light); font-weight: 700; text-align: right; }
.list-header span:last-child { text-align: right; }
.slide-move, .slide-enter-active, .slide-leave-active { transition: all 0.5s ease; }
.slide-enter-from, .slide-leave-to { opacity: 0; transform: translateX(20px); }
</style>

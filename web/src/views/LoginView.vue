<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'

const router = useRouter()
const route = useRoute()
const store = useUserStore()

const username = ref('')
const password = ref('')
const loading = ref(false)

async function handleLogin() {
  if (!username.value || !password.value) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  loading.value = true
  try {
    await store.login(username.value, password.value)
    ElMessage.success('登录成功')
    const redirect = (route.query.redirect as string) ?? '/'
    router.push(redirect)
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <div class="brand-mark">XMYZ</div>
        <h1>志愿者分数服务</h1>
        <p>Volunteer Credit Service</p>
      </div>
      <el-form @submit.prevent="handleLogin">
        <el-form-item>
          <el-input
            v-model="username"
            placeholder="用户名"
            size="large"
            prefix-icon="User"
          />
        </el-form-item>
        <el-form-item>
          <el-input
            v-model="password"
            type="password"
            placeholder="密码"
            size="large"
            prefix-icon="Lock"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <el-button
          type="primary"
          size="large"
          class="login-btn"
          :loading="loading"
          @click="handleLogin"
        >
          登录
        </el-button>
      </el-form>
      <div class="hint">使用管理员账号登录</div>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, var(--color-primary) 0%, #c0392b 100%);
  padding: var(--spacing-md);
}
.login-card {
  width: 100%;
  max-width: 400px;
  background: var(--color-card);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  padding: var(--spacing-2xl) var(--spacing-xl);
}
.brand {
  text-align: center;
  margin-bottom: var(--spacing-xl);
}
.brand-mark {
  width: 56px;
  height: 56px;
  margin: 0 auto var(--spacing-md);
  background: var(--color-primary);
  color: #fff;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
  letter-spacing: -0.5px;
}
.brand h1 {
  margin: 0;
  font-size: var(--text-xl);
  color: var(--color-text);
}
.brand p {
  margin: 4px 0 0;
  color: var(--color-text-placeholder);
  font-size: var(--text-sm);
  letter-spacing: 0.5px;
}
.login-btn {
  width: 100%;
}
.hint {
  text-align: center;
  margin-top: var(--spacing-md);
  color: var(--color-text-placeholder);
  font-size: var(--text-xs);
}
</style>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useAuthStore } from './stores/auth.js'
import AuthPage from './pages/AuthPage.vue'
import SecureWorkspace from './pages/SecureWorkspace.vue'
import './css/auth-workspace.css'

const auth = useAuthStore()
const onUnauthorized = () => auth.reset('Сесію завершено. Увійдіть знову.')
const params = { name: 'TaskFlow', id: 'com.taskflow.app', theme: 'auto' }

onMounted(() => {
  window.addEventListener('taskflow:unauthorized', onUnauthorized)
  void auth.restore()
})
onUnmounted(() => window.removeEventListener('taskflow:unauthorized', onUnauthorized))
</script>

<template>
  <f7-app v-bind="params">
    <f7-view main class="safe-areas">
      <f7-page class="auth-shell">
        <f7-navbar title="TaskFlow" />
        <main class="auth-container">
          <section v-if="!auth.ready" class="auth-panel" role="status">
            Перевірка сесії…
          </section>
          <section v-else-if="auth.restoreError" class="auth-panel">
            <p role="alert">{{ auth.restoreError }}</p>
            <button class="auth-primary" type="button" @click="auth.restore()">Повторити перевірку</button>
          </section>
          <SecureWorkspace v-else-if="auth.authenticated" :key="auth.user.id" />
          <AuthPage v-else />
        </main>
      </f7-page>
    </f7-view>
  </f7-app>
</template>

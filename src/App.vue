<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useAuthStore } from './stores/auth.js'
import AuthPage from './pages/AuthPage.vue'
import SecureWorkspace from './pages/SecureWorkspace.vue'
import KanbanPage from './pages/KanbanPage.vue'
import './css/auth-workspace.css'

const auth = useAuthStore()
const section = ref('board')
const onUnauthorized = () => auth.reset('Сесію завершено. Увійдіть знову.')
const params = { name: 'TaskFlow', id: 'com.taskflow.app', theme: 'auto' }
watch(() => auth.user?.id, () => { section.value = 'board' })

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
          <template v-else-if="auth.authenticated">
            <nav class="auth-switch board-navigation" aria-label="Розділи TaskFlow">
              <button type="button" :aria-pressed="section === 'board'" @click="section = 'board'">Дошка</button>
              <button type="button" :aria-pressed="section === 'workspace'" @click="section = 'workspace'">Завдання і проєкти</button>
            </nav>
            <KanbanPage v-if="section === 'board'" :key="'board:' + auth.user.id" :owner="auth.user.id" />
            <SecureWorkspace v-else :key="'workspace:' + auth.user.id" />
          </template>
          <AuthPage v-else />
        </main>
      </f7-page>
    </f7-view>
  </f7-app>
</template>

<script setup>
import { storeToRefs } from 'pinia'
import AppTabbar from '../components/AppTabbar.vue'
import TaskCard from '../components/TaskCard.vue'
import { useTasksStore } from '../store/tasks.js'
import { useProjectsStore } from '../store/projects.js'
import '../css/task-components.css'
import '../css/task-list.css'

const taskStore = useTasksStore()
const projectStore = useProjectsStore()
const { totalTasks, completedTasks, progressTasks, activeTasks } = storeToRefs(taskStore)
const { projectCount } = storeToRefs(projectStore)
</script>
<template>
  <f7-page name="home" class="tf3-page">
    <f7-navbar title="TaskFlow">
      <f7-nav-right><f7-link href="/about/">Про застосунок</f7-link></f7-nav-right>
    </f7-navbar>
    <div class="tf3-container">
      <section class="tf3-hero">
        <div class="tf3-eyebrow">TASKFLOW / DASHBOARD</div>
        <h1>Панель керування</h1>
        <p>Контролюйте виконання завдань та їхні пріоритети. Проєктів: {{ projectCount }}.</p>
        <f7-link class="server-link" href="/server-data/">
          <f7-icon f7="tray_2" size="18" /> Серверні дані
        </f7-link>
      </section>
      <section class="tf3-stat-grid">
        <div class="tf3-stat"><span class="tf3-stat-label">Усього завдань</span>
          <strong>{{ totalTasks }}</strong></div>
        <div class="tf3-stat"><span class="tf3-stat-label">У роботі</span>
          <strong>{{ progressTasks }}</strong></div>
        <div class="tf3-stat"><span class="tf3-stat-label">Виконано</span>
          <strong>{{ completedTasks }}</strong></div>
      </section>
      <section class="tf3-section">
        <div class="tf3-section-heading">
          <div><div class="tf3-eyebrow">PRIORITY TASKS</div>
            <h2>Актуальні завдання</h2></div>
          <f7-button href="/tasks/" outline small>Переглянути всі</f7-button>
        </div>
        <div v-if="activeTasks.length" class="tf3-task-grid">
          <TaskCard v-for="task in activeTasks" :key="task.id" :task="task"
            :project-title="projectStore.projectTitle(task.projectId)"
            :show-management-actions="false"
            @status-change="taskStore.setTaskStatus"
            @priority-change="taskStore.setTaskPriority" />
        </div>

        <div v-else class="tf3-empty">Наразі всі завдання виконані.</div>
      </section>
    </div>
    <template #fixed>
      <AppTabbar active="home" />
    </template>
  </f7-page>
</template>

<style scoped>
.tf3-hero .server-link {
  display: inline-flex; gap: 9px; align-items: center; margin-top: 16px;
  padding: 9px 16px; background: #14688e; border: 1px solid #308db5;
  color: #fff; font-weight: 600; border-radius: 9px;
}
.tf3-hero .server-link:hover { background: #197da5; }
</style>

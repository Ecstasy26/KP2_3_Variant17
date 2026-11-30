<script setup>
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import AppTabbar from '../components/AppTabbar.vue'
import TaskCard from '../components/TaskCard.vue'
import TaskForm from '../components/TaskForm.vue'
import TaskListControls from '../components/TaskListControls.vue'
import { useTasksStore } from '../store/tasks.js'
import { useProjectsStore } from '../store/projects.js'
import { persistenceState, retrySave } from '../services/persistence.js'
import '../css/task-components.css'
import '../css/task-list.css'
import '../css/persistence.css'

const taskStore = useTasksStore()
const projectStore = useProjectsStore()
const { tasks, visibleTasks, searchText, selectedStatus, selectedPriority, selectedProject, sortOrder } =
  storeToRefs(taskStore)
const { projects } = storeToRefs(projectStore)

const showForm = ref(false)
const editingId = ref(null)
const newProjectTitle = ref('')
const newProjectError = ref('')
const viewMode = ref('list')

const kanbanColumns = computed(() => [
  { status: 'todo', title: 'Заплановано' },
  { status: 'progress', title: 'У роботі' },
  { status: 'done', title: 'Виконано' },
].map((column) => ({
  ...column,
  tasks: visibleTasks.value.filter((task) => task.status === column.status),
})))

const editingTask = computed(() => tasks.value.find((task) => task.id === editingId.value) ?? null)
const projectStats = computed(() => projects.value.map((project) => ({
  ...project,
  taskCount: tasks.value.filter((task) => task.projectId === project.id).length,
})))

const saveMessage = computed(() => {
  if (persistenceState.status === 'loading') return 'Завантаження локальних даних…'
  if (persistenceState.status === 'saving') return 'Збереження змін у IndexedDB…'
  if (persistenceState.status === 'saved') return 'Усі зміни збережено в цьому браузері.'
  return persistenceState.error || 'Помилка локального збереження.'
})

function createProject() {
  const project = projectStore.addProject(newProjectTitle.value)
  if (!project) {
    newProjectError.value = 'Назва: 3–40 символів. Не повторюйте назви проєктів.'
    return
  }
  newProjectTitle.value = ''
  newProjectError.value = ''
  selectedProject.value = project.id
}

function startCreate() {
  editingId.value = null
  showForm.value = true
}

function startEdit(id) {
  editingId.value = id
  showForm.value = true
}

function cancelForm() {
  editingId.value = null
  showForm.value = false
}

function saveTask(values) {
  const saved = values.id === null ? taskStore.addTask(values) : taskStore.updateTask(values)
  if (saved) cancelForm()
}

function handleDelete(id) {
  const task = tasks.value.find((item) => item.id === Number(id))
  if (!task) return

  const confirmed = window.confirm(`Видалити завдання «${task.title}»?`)
  if (!confirmed) return

  if (taskStore.deleteTask(id) && editingId.value === id) cancelForm()
}
</script>

<template>
  <f7-page name="tasks" class="tf3-page">
    <f7-navbar title="Мої завдання" />

    <div class="tf3-container">
      <section class="tf3-hero">
        <div class="tf3-eyebrow">TASKFLOW / TASK MANAGER</div>
        <h1>Керування завданнями і проєктами</h1>
        <p>Pinia керує станом, IndexedDB зберігає завдання та проєкти локально.</p>
        <button
          type="button"
          class="tf5-btn tf5-btn--primary tf5-new"
          @click="startCreate"
        >
          + Додати завдання
        </button>
      </section>

      <section
        class="tf7-persistence"
        :class="`tf7-persistence--${persistenceState.status}`"
        role="status"
        aria-live="polite"
      >
        <strong>Локальне збереження</strong>
        <span>{{ saveMessage }}</span>
        <button v-if="persistenceState.canRetry" type="button" class="tf5-btn" @click="retrySave">
          Повторити збереження
        </button>
      </section>

      <section class="tf5-panel tf6-project-panel" aria-label="Проєкти">
        <h2>Мої проєкти</h2>
        <div class="tf6-project-list">
          <span v-for="project in projectStats" :key="project.id" class="tf6-project-pill">
            {{ project.title }} <strong>{{ project.taskCount }}</strong>
          </span>
        </div>
        <form class="tf6-project-form" @submit.prevent="createProject">
          <label>
            Назва нового проєкту
            <input
              v-model="newProjectTitle"
              type="text"
              maxlength="40"
              placeholder="Наприклад: Лабораторні"
              @input="newProjectError = ''"
            />
          </label>
          <button type="submit" class="tf5-btn tf5-btn--primary">Створити проєкт</button>
        </form>
        <p v-if="newProjectError" class="tf5-error" role="alert">{{ newProjectError }}</p>
      </section>

      <TaskForm
        v-if="showForm"
        :key="editingId ?? 'new'"
        :task="editingTask"
        :projects="projects"
        @save="saveTask"
        @cancel="cancelForm"
      />

      <TaskListControls
        v-model:search="searchText"
        v-model:status="selectedStatus"
        v-model:priority="selectedPriority"
        v-model:project="selectedProject"
        v-model:sort="sortOrder"
        :projects="projects"
        @reset="taskStore.resetFilters"
      />

      <section class="tf3-section">
        <div class="tf3-section-heading">
          <div>
            <div class="tf3-eyebrow">{{ viewMode === 'kanban' ? 'KANBAN' : 'TASK LIST' }}</div>
            <h2>{{ viewMode === 'kanban' ? 'Дошка завдань' : 'Список завдань' }}</h2>
          </div>
          <div class="tf3-counter">
            Показано: {{ visibleTasks.length }} із {{ tasks.length }}
          </div>
        </div>

        <div class="tf9-view-switch" role="group" aria-label="Вигляд списку завдань">
          <button
            v-for="[mode, label] in [['list', 'Список'], ['kanban', 'Kanban']]"
            :key="mode"
            type="button"
            class="tf5-btn"
            :class="{ 'tf5-btn--primary': viewMode === mode }"
            :aria-pressed="viewMode === mode"
            @click="viewMode = mode"
          >{{ label }}</button>
        </div>

        <div v-if="viewMode === 'kanban'" class="tf9-kanban" aria-label="Kanban-дошка">
          <section v-for="column in kanbanColumns" :key="column.status" class="tf9-kanban-column">
            <h3>{{ column.title }} <span>{{ column.tasks.length }}</span></h3>
            <TaskCard
              v-for="task in column.tasks"
              :key="task.id"
              :task="task"
              :project-title="projectStore.projectTitle(task.projectId)"
              @status-change="taskStore.setTaskStatus"
              @priority-change="taskStore.setTaskPriority"
              @edit="startEdit"
              @delete="handleDelete"
            />
            <p v-if="!column.tasks.length">Немає завдань</p>
          </section>
        </div>

        <div v-else-if="visibleTasks.length" class="tf3-task-grid">
          <TaskCard
            v-for="task in visibleTasks"
            :key="task.id"
            :task="task"
            :project-title="projectStore.projectTitle(task.projectId)"
            @status-change="taskStore.setTaskStatus"
            @priority-change="taskStore.setTaskPriority"
            @edit="startEdit"
            @delete="handleDelete"
          />
        </div>

        <div v-else class="tf5-empty">
          <p>За поточними умовами завдань не знайдено.</p>
          <button type="button" class="tf5-btn" @click="taskStore.resetFilters">
            Показати всі завдання
          </button>
        </div>
      </section>
    </div>

    <template #fixed>
      <AppTabbar active="tasks" />
    </template>
  </f7-page>
</template>

<style scoped>
.tf9-view-switch {
  display: flex;
  gap: 8px;
  margin: 0 0 14px;
}

.tf9-kanban {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

.tf9-kanban-column {
  min-width: 0;
  padding: 12px;
  border: 1px solid #28435f;
  border-radius: 12px;
  background: #101d2e;
  overflow-wrap: anywhere;
}

.tf9-kanban-column h3 {
  margin: 0 0 10px;
  color: #edf4ff;
}

.tf9-kanban-column h3 span {
  margin-left: 6px;
  color: #71d7ff;
}

.tf9-kanban-column :deep(.tf3-task-card) {
  margin-bottom: 10px;
}

@media (max-width: 780px) {
  .tf9-kanban { grid-template-columns: 1fr; }
}
</style>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../services/secureApi.js'
import { useAuthStore } from '../stores/auth.js'

const auth = useAuthStore()
const kind = ref('tasks')
const projects = ref([])
const tasks = ref([])
const editor = reactive({ id: null, title: '', description: '', status: 'todo', priority: 'medium', projectId: '', dueDate: '' })
const busy = ref(false)
const error = ref('')
const workspaceNotice = ref('')
const rows = computed(() => kind.value === 'tasks' ? tasks.value : projects.value)
const isTask = computed(() => kind.value === 'tasks')
const statusLabels = { todo: 'Заплановано', in_progress: 'У роботі', done: 'Виконано' }
const priorityLabels = { low: 'Низький', medium: 'Середній', high: 'Високий' }
const projectNames = computed(() => new Map(projects.value.map(p => [p.id, p.name])))

function reset() {
  Object.assign(editor, { id: null, title: '', description: '', status: 'todo', priority: 'medium', projectId: '', dueDate: '' })
}

function switchKind(value) {
  kind.value = value
  error.value = ''
  workspaceNotice.value = ''
  reset()
}

async function load() {
  const [p, t] = await Promise.all([api('/projects'), api('/tasks')])
  projects.value = p
  tasks.value = t
}

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  workspaceNotice.value = ''
  try {
    await action()
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

function edit(row) {
  Object.assign(editor, {
    id: row.id,
    title: row.title ?? row.name,
    description: row.description ?? '',
    status: row.status ?? 'todo',
    priority: row.priority ?? 'medium',
    projectId: row.projectId ?? '',
    dueDate: row.dueDate ?? '',
  })
  error.value = ''
  workspaceNotice.value = ''
}

function pathFor(id) {
  return '/' + kind.value + (id === null ? '' : '/' + encodeURIComponent(id))
}

function save() {
  return run(async () => {
    const input = isTask.value ? {
      title: editor.title,
      description: editor.description,
      status: editor.status,
      priority: editor.priority,
      projectId: editor.projectId || null,
      dueDate: editor.dueDate || null,
    } : { name: editor.title, description: editor.description }
    const change = editor.id !== null
    await api(pathFor(editor.id), change ? 'PUT' : 'POST', input)
    reset()
    await load()
    workspaceNotice.value = change ? 'Зміни збережено.' : (isTask.value ? 'Завдання створено.' : 'Проєкт створено.')
  })
}

function remove(row) {
  if (busy.value || !window.confirm('Видалити «' + (row.title ?? row.name) + '»?')) return
  return run(async () => {
    await api(pathFor(row.id), 'DELETE')
    if (editor.id === row.id) reset()
    await load()
    workspaceNotice.value = 'Запис видалено.'
  })
}

onMounted(() => run(load))
</script>

<template>
  <section aria-label="Приватний робочий простір">
    <header class="workspace-heading">
      <div>
        <span class="auth-overline">Мій TaskFlow</span>
        <h1>Робочий простір</h1>
      </div>
      <div class="workspace-account">
        <span>{{ auth.user.email }}</span>
        <button type="button" class="auth-secondary" :disabled="busy" @click="run(() => auth.logout())">Вийти</button>
      </div>
    </header>

    <nav class="auth-switch workspace-tabs" aria-label="Записи акаунта">
      <button type="button" :aria-pressed="isTask" :disabled="busy" @click="switchKind('tasks')">
        Завдання <span>{{ tasks.length }}</span>
      </button>
      <button type="button" :aria-pressed="!isTask" :disabled="busy" @click="switchKind('projects')">
        Проєкти <span>{{ projects.length }}</span>
      </button>
    </nav>

    <div class="workspace-feedback">
      <p v-if="error" role="alert" class="auth-alert">{{ error }}</p>
      <p v-if="workspaceNotice" role="status" class="auth-info">{{ workspaceNotice }}</p>
    </div>

    <div class="workspace-grid">
      <section class="auth-panel">
        <h2>{{ editor.id !== null ? 'Редагування' : (isTask ? 'Нове завдання' : 'Новий проєкт') }}</h2>
        <form class="auth-form" @submit.prevent="save">
          <fieldset :disabled="busy">
            <label>Назва <input v-model="editor.title" required :maxlength="isTask ? 150 : 100"></label>
            <label>Опис <textarea v-model="editor.description" rows="3" maxlength="2000"></textarea></label>
            <template v-if="isTask">
              <div class="workspace-pair">
                <label>Статус <select name="status" v-model="editor.status">
                  <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                </select></label>
                <label>Пріоритет <select name="priority" v-model="editor.priority">
                  <option v-for="(label, value) in priorityLabels" :key="value" :value="value">{{ label }}</option>
                </select></label>
              </div>
              <label>Проєкт <select name="projectId" v-model="editor.projectId">
                <option value="">Без проєкту</option>
                <option v-for="project in projects" :key="project.id" :value="project.id">{{ project.name }}</option>
              </select></label>
              <label>Термін <input v-model="editor.dueDate" type="date"></label>
            </template>
            <div class="workspace-actions">
              <button class="auth-primary" type="submit">{{ editor.id === null ? 'Створити' : 'Зберегти' }}</button>
              <button v-if="editor.id !== null" class="auth-secondary" type="button" @click="reset">Скасувати</button>
            </div>
          </fieldset>
        </form>
      </section>
      <section class="auth-panel workspace-list" :aria-label="isTask ? 'Мої завдання' : 'Мої проєкти'">
        <div class="workspace-list-heading">
          <h2>{{ isTask ? 'Мої завдання' : 'Мої проєкти' }}</h2>
          <button class="auth-secondary" type="button" :disabled="busy" @click="run(load)">Оновити</button>
        </div>
        <p v-if="busy && !rows.length" role="status" class="auth-muted">Завантаження…</p>
        <p v-else-if="!rows.length" class="workspace-empty">Тут поки немає записів.</p>
        <article v-for="row in rows" :key="row.id" class="workspace-row">
          <h3>{{ row.title ?? row.name }}</h3>
          <p v-if="row.description" class="auth-muted">{{ row.description }}</p>
          <div v-if="isTask" class="workspace-tags">
            <span class="workspace-badge" :class="'status-' + row.status">{{ statusLabels[row.status] }}</span>
            <span class="workspace-badge">Пріоритет: {{ priorityLabels[row.priority] }}</span>
            <span class="workspace-badge">{{ projectNames.get(row.projectId) ?? 'Без проєкту' }}</span>
            <span v-if="row.dueDate" class="workspace-badge">Термін: {{ row.dueDate }}</span>
          </div>
          <div class="workspace-actions">
            <button class="auth-secondary" type="button" :disabled="busy" @click="edit(row)">Редагувати</button>
            <button class="auth-danger" type="button" :disabled="busy" @click="remove(row)">Видалити</button>
          </div>
        </article>
      </section>
    </div>
  </section>
</template>

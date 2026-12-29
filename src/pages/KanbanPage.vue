<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useAuthStore } from '../stores/auth.js'
import { readBoard, enqueue, discardIssue } from '../services/boardDb.js'
import { session } from '../services/secureApi.js'
import { syncBoard } from '../services/syncBoard.js'
import { isStatusConflict } from '../services/statusConflict.js'
import '../css/kanban.css'

const props = defineProps({ owner: { type: String, required: true } })
const auth = useAuthStore()
const labels = { todo: 'Нові', in_progress: 'У роботі', done: 'Виконано' }
const statuses = Object.keys(labels)
const board = ref({ cards: [], pending: [] })
const ready = ref(false)
const online = ref(navigator.onLine)
const syncing = ref(false)
const signingOut = ref(false)
const error = ref('')
const writing = reactive(new Set())
let channel
let mounted = false
let syncAgain = false

const savedById = computed(() => new Map(board.value.cards.map(card => [card.id, card])))
const pendingById = computed(() => new Map(board.value.pending.map(edit => [edit.taskId, edit])))
const problems = computed(() => board.value.pending.filter(edit => edit.issue))
const conflictCount = computed(() => board.value.pending.filter(isStatusConflict).length)
const columns = computed(() => {
  const groups = { todo: [], in_progress: [], done: [] }
  for (const card of board.value.cards) {
    const edit = pendingById.value.get(card.id)
    const status = edit && !edit.issue ? edit.status : card.status
    groups[status]?.push({ ...card, status, waiting: Boolean(edit && !edit.issue) })
  }
  return groups
})

async function reloadBoard() {
  const next = await readBoard(props.owner)
  if (mounted) board.value = next
}

function showError(e) {
  if (mounted) error.value = e.name === 'ConstraintError' ? 'Ця картка вже має зміну в черзі.' : e.message
}

async function synchronize() {
  if (!mounted || !online.value) return
  if (syncing.value) {
    syncAgain = true
    return
  }
  const token = session.get()
  if (!token) return
  syncing.value = true
  error.value = ''
  try {
    await syncBoard(props.owner, token)
    await reloadBoard()
    channel?.postMessage('board-changed')
  } catch (e) {
    showError(e)
  } finally {
    syncing.value = false
    const queued = syncAgain
    syncAgain = false
    if (queued && mounted && online.value) void synchronize()
  }
}

async function move(card, event) {
  const select = event.target
  const next = select.value
  const saved = savedById.value.get(card.id)
  if (!saved || next === card.status || pendingById.value.has(card.id) || writing.has(card.id)) {
    select.value = card.status
    return
  }
  writing.add(card.id)
  error.value = ''
  try {
    await enqueue(props.owner, saved, next)
  } catch (e) {
    select.value = card.status
    showError(e)
    return
  } finally {
    try {
      await reloadBoard()
      channel?.postMessage('board-changed')
    } catch (e) { showError(e) }
    writing.delete(card.id)
  }
  if (online.value) void synchronize()
}

async function accept(edit) {
  writing.add(edit.taskId)
  try {
    await discardIssue(props.owner, edit)
    await reloadBoard()
    channel?.postMessage('board-changed')
  } catch (e) { showError(e) }
  finally { writing.delete(edit.taskId) }
}

function connectionChanged() {
  online.value = navigator.onLine
  if (online.value) void synchronize()
}

async function logout() {
  signingOut.value = true
  error.value = ''
  try { await auth.logout() }
  catch (e) { showError(e) }
  finally { signingOut.value = false }
}

onMounted(async () => {
  mounted = true
  window.addEventListener('online', connectionChanged)
  window.addEventListener('offline', connectionChanged)
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('taskflow-board-' + props.owner)
    channel.onmessage = () => { void reloadBoard().catch(showError) }
  }
  try { await reloadBoard() }
  catch (e) { showError(e) }
  finally { ready.value = true }
  if (online.value) void synchronize()
})

onUnmounted(() => {
  mounted = false
  window.removeEventListener('online', connectionChanged)
  window.removeEventListener('offline', connectionChanged)
  channel?.close()
  channel = undefined
})
</script>

<template>
  <section aria-label="Kanban-дошка">
    <header class="workspace-heading board-heading">
      <div>
        <span class="auth-overline">Мій TaskFlow</span>
        <h1>Дошка завдань</h1>
      </div>
      <div class="workspace-account">
        <span>{{ auth.user.email }}</span>
        <button class="auth-secondary" type="button" :disabled="signingOut || !online" @click="logout">Вийти</button>
      </div>
    </header>

    <div class="board-toolbar" aria-label="Підключення і черга">
      <div class="board-metrics">
        <span class="board-state" :class="{ 'board-offline': !online }" role="status">{{ online ? 'Онлайн' : 'Офлайн' }}</span>
        <span class="board-queue" role="status">Черга: <strong>{{ board.pending.length }}</strong></span>
        <span class="board-queue board-conflicts" role="status">Конфліктів: <strong>{{ conflictCount }}</strong></span>
      </div>
      <button class="auth-primary" type="button" :disabled="!online || syncing || !ready" @click="synchronize">
        {{ syncing ? 'Синхронізація…' : 'Синхронізувати' }}
      </button>
    </div>
    <p v-if="!online" class="board-help">Можна змінити статус наявної картки. Зміна залишиться в черзі до підключення.</p>
    <p v-if="error" role="alert" class="auth-alert">{{ error }}</p>

    <section v-if="problems.length" class="board-problems" aria-labelledby="board-issues-heading">
      <h2 id="board-issues-heading">Потрібна увага</h2>
      <article v-for="edit in problems" :key="edit.operationId" class="board-problem">
        <div>
          <h3>{{ edit.title }}</h3>
          <p>{{ typeof edit.issue === 'string' ? edit.issue : edit.issue.text }}</p>
          <p v-if="isStatusConflict(edit) && savedById.has(edit.taskId)">Стан сервера: <strong>{{ labels[savedById.get(edit.taskId).status] }}</strong></p>
          <p>Ваш вибір: <strong>{{ labels[edit.status] }}</strong></p>
        </div>
        <button class="auth-secondary" type="button" :disabled="writing.has(edit.taskId)" @click="accept(edit)">
          {{ isStatusConflict(edit) ? 'Прийняти стан сервера' : 'Прибрати намір' }}
        </button>
      </article>
    </section>

    <p v-if="!ready" class="auth-muted" role="status">Завантаження дошки…</p>
    <div v-else class="board-columns">
      <section v-for="status in statuses" :key="status" class="board-column" :data-status="status" :aria-label="labels[status]">
        <div class="board-column-heading">
          <h2>{{ labels[status] }}</h2>
          <span>{{ columns[status].length }}</span>
        </div>
        <p v-if="!columns[status].length" class="board-empty">Немає карток</p>
        <article v-for="card in columns[status]" :key="card.id" class="board-card" :class="{ 'board-card-waiting': card.waiting }">
          <h3>{{ card.title }}</h3>
          <div class="board-card-meta">
            <span>Версія {{ card.status_version }}</span>
            <span v-if="card.waiting" class="board-waiting">Очікує</span>
          </div>
          <label class="board-choice">
            <span>Статус</span>
            <select :value="card.status" :aria-label="'Статус: ' + card.title"
              :disabled="pendingById.has(card.id) || writing.has(card.id)" @change="move(card, $event)">
              <option v-for="value in statuses" :key="value" :value="value">{{ labels[value] }}</option>
            </select>
          </label>
        </article>
      </section>
    </div>
  </section>
</template>

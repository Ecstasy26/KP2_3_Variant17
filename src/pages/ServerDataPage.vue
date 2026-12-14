<script setup>
import { nextTick, onMounted, reactive, ref } from 'vue'
import { getStatistics, projectsApi, tasksApi } from '../services/d1-client.js'

const labels = { todo: 'Заплановано', in_progress: 'У роботі', done: 'Виконано' }
const priorities = { low: 'Низький', medium: 'Середній', high: 'Високий' }
const projects = ref([])
const tasks = ref([])
const stats = ref({ total: 0, byStatus: {} })
const busy = ref(false)
const error = ref('')
const loaded = ref(false)
const connected = ref(false)
const editor = ref(null)
const draft = ref({})
const editingId = ref(null)
const isTask = ref(false)
const search = ref('')
const filters = reactive({ status: '', q: '' })
const limit = 5
const offset = ref(0)
const total = ref(0)

function projectName(id) {
  return projects.value.find(p => p.id === id)?.name || 'Без проєкту'
}
function readableDate(s) {
  return s ? s.split('-').reverse().join('.') : 'Без терміну'
}
async function execute(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try { await action() }
  catch (e) { error.value = e.message }
  finally { busy.value = false }
}

async function refresh(start = offset.value, selection = filters) {
  const list = n => tasksApi.list({ ...selection, limit, offset: n })
  try {
    const [p, s, page] = await Promise.all([projectsApi.list(), getStatistics(), list(start)])
    // Коли видалили останню картку сторінки, повертаємось до непорожньої.
    const end = Math.max(0, Math.ceil(page.total / limit) - 1) * limit
    const next = Math.min(start, end)
    const t = next === start ? page : await list(next)
    projects.value = p.data
    stats.value = s
    tasks.value = t.data
    total.value = t.total
    offset.value = next
    Object.assign(filters, selection)
    connected.value = true
    loaded.value = true
  } catch (e) {
    connected.value = false
    throw e
  }
}

const load = () => execute(() => refresh())
function filter(status, q) {
  execute(async () => {
    await refresh(0, { status, q: q.trim() })
    search.value = filters.q
  })
}
onMounted(load)

async function openEditor(task, row = null) {
  isTask.value = task
  editingId.value = row?.id ?? null
  error.value = ''
  draft.value = task ? {
    title: row?.title ?? '', description: row?.description ?? '',
    priority: row?.priority ?? 'medium', status: row?.status ?? 'todo',
    projectId: row?.projectId ?? null, dueDate: row?.dueDate ?? '',
  } : { name: row?.name ?? '', description: row?.description ?? '' }
  await nextTick()
  editor.value.showModal()
}
function closeEditor() {
  error.value = ''
  editor.value.close()
}

function save() {
  execute(async () => {
    const api = isTask.value ? tasksApi : projectsApi
    const data = { ...draft.value }
    if (isTask.value && !data.dueDate) data.dueDate = null
    if (editingId.value) await api.update(editingId.value, data)
    else await api.create(data)
    closeEditor()
    if (isTask.value) {
      search.value = ''
      await refresh(0, { status: '', q: '' })
    } else await refresh()
  })
}
function remove(task, row) {
  const msg = task ? 'Видалити завдання «' + row.title + '»?'
    : 'Видалити проєкт «' + row.name + '»? Завдання залишаться без проєкту.'
  if (!window.confirm(msg)) return
  execute(async () => {
    await (task ? tasksApi : projectsApi).remove(row.id)
    await refresh()
  })
}
</script>

<template>
  <f7-page name="server-data" class="tf3-page">
    <f7-navbar title="TaskFlow" back-link="Головна" />
    <main class="sd" :aria-busy="busy">
      <header class="sd-row">
        <div>
          <h1>Серверні дані</h1>
          <p>Проєкти й завдання в D1 зберігаються окремо від локальної дошки.</p>
        </div>
        <div class="sd-row tools">
          <span class="connection" :class="{ online: connected && !busy }" role="status">
            {{ busy ? 'Оновлення…' : connected ? 'D1 підключено' : 'Немає зв’язку' }}
          </span>
          <button :disabled="busy" @click="load"><f7-icon f7="arrow_clockwise" size="15" /> Оновити дані</button>
        </div>
      </header>
      <div v-if="error && !editor?.open" role="alert">{{ error }}</div>

      <template v-if="loaded">
        <nav aria-label="Завдання за статусом" class="counts">
          <button v-for="(label, key) in { '': 'Усього завдань', ...labels }" :key="key"
                  :aria-pressed="filters.status === key" :disabled="busy"
                  :class="key" @click="filter(key, search)">
            <span>{{ label }}</span>
            <strong>{{ key ? stats.byStatus[key] : stats.total }}</strong>
          </button>
        </nav>
        <div class="panels">
          <section class="projects">
            <div class="sd-row">
              <h2>Проєкти <small>{{ projects.length }}</small></h2>
              <button :disabled="busy || !connected" @click="openEditor(false)">+ Проєкт</button>
            </div>
            <p class="empty" v-if="!projects.length">Проєктів ще немає.</p>
            <article v-for="p in projects" :key="p.id">
              <h3><f7-icon f7="folder" size="17" /> {{ p.name }}</h3>
              <p v-if="p.description">{{ p.description }}</p>
              <div class="tools">
                <button :disabled="busy || !connected" @click="openEditor(false, p)">Редагувати</button>
                <button :disabled="busy || !connected" class="remove" @click="remove(false, p)">Видалити</button>
              </div>
            </article>
          </section>

          <section class="tasks">
            <div class="sd-row">
              <h2>Завдання <small>{{ total }}</small></h2>
              <button class="primary" :disabled="busy || !connected" @click="openEditor(true)">+ Завдання</button>
            </div>
            <form class="tools search" @submit.prevent="filter(filters.status, search)">
              <input v-model="search" type="search" aria-label="Пошук за назвою" placeholder="Пошук за назвою" maxlength="150" />
              <button :disabled="busy">Знайти</button>
              <button v-if="filters.q || filters.status" type="button" :disabled="busy" @click="filter('', '')">Скинути</button>
            </form>
            <p class="empty" v-if="!total">{{ filters.q || filters.status ? 'За цими умовами завдань немає.' : 'Завдань ще немає.' }}</p>
            <article v-for="t in tasks" :key="t.id">
              <div class="sd-row">
                <h3>{{ t.title }}</h3>
                <span class="badge" :class="t.status">{{ labels[t.status] }}</span>
              </div>
              <p v-if="t.description">{{ t.description }}</p>
              <div class="meta">
                <span><f7-icon f7="folder" size="15" /> {{ projectName(t.projectId) }}</span>
                <span><f7-icon f7="calendar" size="15" /> {{ readableDate(t.dueDate) }}</span>
                <span :class="t.priority"><f7-icon f7="flag" size="15" /> {{ priorities[t.priority] }}</span>
              </div>
              <div class="tools">
                <button :disabled="busy || !connected" @click="openEditor(true, t)">Редагувати</button>
                <button :disabled="busy || !connected" class="remove" @click="remove(true, t)">Видалити</button>
              </div>
            </article>
            <div v-if="total > limit" class="sd-row pager">
              <button :disabled="busy || !offset" @click="execute(() => refresh(offset - limit))">Назад</button>
              <span>{{ offset + 1 }}–{{ offset + tasks.length }} з {{ total }}</span>
              <button :disabled="busy || offset + limit >= total" @click="execute(() => refresh(offset + limit))">Далі</button>
            </div>
          </section>
        </div>
      </template>
      <dialog ref="editor" aria-labelledby="editor-title" @cancel.prevent="!busy && closeEditor()">
        <form @submit.prevent="save">
          <h2 id="editor-title">{{ editingId ? 'Редагування' : 'Створення' }} {{ isTask ? 'завдання' : 'проєкту' }}</h2>
          <label v-if="isTask">Назва завдання<input v-model.trim="draft.title" maxlength="150" required autofocus /></label>
          <label v-else>Назва проєкту<input v-model.trim="draft.name" maxlength="100" required autofocus /></label>
          <label>Опис<textarea v-model.trim="draft.description" maxlength="2000" rows="2" /></label>
          <template v-if="isTask">
            <div class="pair">
              <label>Статус<select v-model="draft.status">
                <option v-for="(name,key) in labels" :key="key" :value="key">{{ name }}</option>
              </select></label>
              <label>Пріоритет<select v-model="draft.priority">
                <option v-for="(name,key) in priorities" :key="key" :value="key">{{ name }}</option>
              </select></label>
            </div>
            <label>Проєкт<select v-model="draft.projectId">
              <option :value="null">Без проєкту</option>
              <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select></label>
            <label>Термін виконання<input v-model="draft.dueDate" type="date" min="0001-01-01" max="9999-12-31" /></label>
          </template>
          <div role="alert" v-if="error">{{ error }}</div>
          <div class="tools">
            <button type="submit" class="primary" :disabled="busy">{{ editingId ? 'Зберегти' : 'Створити' }}</button>
            <button type="button" :disabled="busy" @click="closeEditor">Скасувати</button>
          </div>
        </form>
      </dialog>
    </main>
  </f7-page>
</template>

<style scoped>
.sd { max-width: 1100px; margin: auto; padding: 26px 20px 60px; color: #edf5ff; font-size: 14px; line-height: 1.5; }
.sd, .sd * { box-sizing: border-box; }
.sd h1, .sd h2, .sd h3, .sd p { margin: 0; overflow-wrap: anywhere; }
.sd h1 { font-size: 27px; }
.sd h2 { font-size: 20px; }
.sd h3 { font-size: 16px; }
.sd p { color: #b0c4da; margin-top: 5px; white-space: pre-wrap; }
.sd small { margin-left: 5px; font-size: 14px; color: #87cfea; }
.sd-row, .tools, .meta { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.sd-row { justify-content: space-between; }
.sd button { width: auto; padding: 8px 13px; border: 1px solid #38536e; border-radius: 8px; background: #1c344b; color: #e0efff;
  font: inherit; font-weight: 600; cursor: pointer; display: inline-flex; justify-content: center; align-items: center; gap: 7px; }
.sd .primary { background: #117aaa; border-color: #2599c8; color: #fff; }
.sd .remove { background: transparent; border-color: transparent; color: #ffa7b1; }
.sd button:hover:not(:disabled) { background: #264e6e; border-color: #4197bd; }
.sd button:disabled { opacity: .55; cursor: default; }
.sd :focus-visible { outline: 2px solid #7cdafa; outline-offset: 2px; }
.sd .connection { color: #f6c77f; margin-right: 5px; font-size: 13px; }
.sd .connection::before, .counts span::before { content: ''; display: inline-block; margin-right: 8px;
  width: 8px; height: 8px; background: currentColor; border-radius: 50%; }
.sd .online { color: #70dab7; }
.sd [role=alert] { margin: 12px 0; padding: 14px; border: 1px solid #984557;
  color: #ffd6d9; background: #3c2433; border-radius: 9px; }
.counts { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 12px; margin: 22px 0; }
.sd .counts button { justify-content: space-between; padding: 13px 16px; background: #142237; border: 1px solid #2d425d; }
.sd .counts strong { font-size: 23px; color: #fff; }
.sd .counts button[aria-pressed=true] { background: #153550; border-color: #38b2e1; }
.sd .counts span::before { background: #59c6f2; }
.sd .counts .todo span::before { background: #91bafa; }
.sd .counts .done span::before { background: #69d9ac; }
.sd .counts .in_progress span::before { background: #efb863; }
.panels, .pair { display: grid; align-items: start; gap: 16px; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
.sd section, .sd dialog { border: 1px solid #29425f; background: #142237; border-radius: 14px; padding: 20px; }
.sd article { border-top: 1px solid #2d425d; margin-top: 16px; padding-top: 16px; }
.sd .tools, .sd .sd-row { min-width: 0; }
.sd article .tools, .sd .search, .sd .pager, .sd .meta { margin-top: 15px; }
.sd article .tools button { font-size: 13px; padding: 6px 10px; }
.sd .meta { color: #c6daef; font-size: 13px; gap: 8px 20px; }
.sd .meta span { overflow-wrap: anywhere; }
.sd .meta i, .sd h3 i { color: #7fc8ea; margin-right: 4px; }
.sd .meta .high, .sd .meta .high i { color: #ffadbd; }
.sd .badge { display: inline-block; height: auto; padding: 4px 10px; border-radius: 20px;
  background: #253f66; color: #bbd7ff; font-size: 12px; font-weight: 600; }
.sd .badge.done { background: #17483b; color: #90edc7; }
.sd .badge.in_progress { background: #564021; color: #ffda95; }
.sd .empty { text-align: center; margin-top: 20px; padding: 20px 0; }
.sd dialog { color: inherit; width: min(460px,94vw); max-height: 90vh; margin: auto; }
.sd dialog::backdrop { background: rgba(1, 6, 16, .75); }
.sd dialog form, .sd label { display: grid; gap: 13px; }
.sd label { gap: 5px; font-weight: 600; font-size: 13px; }
.sd .pair { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.sd input, .sd textarea, .sd select { width: 100%; min-width: 0; display: block; padding: 9px 10px;
  background: #0b1727; border: 1px solid #3a5677; border-radius: 8px; color: #f2f7ff;
  line-height: 1.5; font-family: inherit; font-weight: 400; font-size: 14px;
  color-scheme: dark; appearance: auto; }
.sd input::placeholder { color: #98acc2; }
.sd .search input { flex: 1 1 125px; }
@media (max-width: 850px) {
  .panels { grid-template-columns: 1fr; }
  .counts { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 500px) {
  .sd, .sd section { padding: 14px 12px; }
  .sd { padding-bottom: 40px; }
  .sd .counts button { padding: 8px; font-size: 12px; }
  .sd .counts strong { font-size: 18px; }
  .sd .counts { gap: 6px; margin: 14px 0; }
  .sd .counts span::before { display: none; }
  .sd .tools { gap: 6px; }
  .sd button { padding: 8px; font-size: 13px; }
  .sd .pair { grid-template-columns: 1fr; }
}
</style>

const localHost = ['localhost', '127.0.0.1'].includes(location.hostname)
const base = (import.meta.env.VITE_API_URL || (localHost ? 'http://localhost:8787' : '')).replace(/\/+$/, '')

async function request(path, method = 'GET', data) {
  if (!base) {
    throw new Error('Серверні дані доступні в локальній версії TaskFlow. Відкрийте localhost:5173 із запущеним Worker.')
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const options = { method, cache: 'no-store', signal: controller.signal }
    if (data !== undefined) {
      options.headers = { 'Content-Type': 'application/json' }
      options.body = JSON.stringify(data)
    }
    const response = await fetch(base + '/api' + path, options)
    if (response.status === 204) return null
    const payload = await response.json()
    if (!response.ok) throw new Error('HTTP ' + response.status + ': ' + payload.error)
    return payload
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Сервер довго не відповідає. Оновіть дані.')
    if (e instanceof TypeError) throw new Error('Немає зв’язку з API. Запустіть Worker і натисніть «Оновити дані».')
    if (e instanceof SyntaxError) throw new Error('Сервер не повернув JSON. Перевірте адресу API.')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

function resource(name) {
  const path = '/' + name
  const item = id => path + '/' + encodeURIComponent(id)
  return {
    list: async (params = {}) => {
      const qs = new URLSearchParams()
      for (const [key, value] of Object.entries(params)) {
        if (value !== '' && value != null) qs.set(key, value)
      }
      return request(path + (qs.size ? '?' + qs : ''))
    },
    get: async id => (await request(item(id))).data,
    create: async input => (await request(path, 'POST', input)).data,
    update: async (id, input) => (await request(item(id), 'PUT', input)).data,
    remove: id => request(item(id), 'DELETE'),
  }
}

export const projectsApi = resource('projects')
export const tasksApi = resource('tasks')
export const getStatistics = async () => (await request('/statistics')).data

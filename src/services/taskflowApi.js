// Виклики навчального API. Результати не додаються до Pinia або IndexedDB.
const API_BASE_URL = (import.meta.env.VITE_TASKFLOW_API_URL || 'http://localhost:8787').replace(/\/+$/, '')
const DEFAULT_TIMEOUT_MS = 5000

async function apiRequest(path, { timeoutMs = DEFAULT_TIMEOUT_MS, body, method = 'GET' } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      body,
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
    })
    const data = await response.json().catch((error) => {
      if (controller.signal.aborted) throw error
      return null
    })

    if (!response.ok || data === null) {
      const message = data?.message || data?.error || (response.ok ? 'API не повернуло JSON.' : 'Помилка API.')
      throw Object.assign(new Error(message), { status: response.status, details: data })
    }

    return data
  } catch (error) {
    if (controller.signal.aborted) {
      throw Object.assign(new Error(`Перевищено час очікування API (${timeoutMs} мс).`), {
        code: 'API_TIMEOUT',
        cause: error,
      })
    }
    if (error instanceof TypeError) {
      throw Object.assign(new Error('Не вдалося з’єднатися з API. Перевірте адресу, Worker і CORS.'), {
        code: 'API_NETWORK',
        cause: error,
      })
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export function getHealth({ timeoutMs } = {}) {
  return apiRequest('/api/health', { timeoutMs })
}

export function getTasks({ status = '', search = '', priority = '', limit, offset, timeoutMs } = {}) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (search) params.set('q', search)
  if (priority) params.set('priority', priority)
  if (limit !== undefined) params.set('limit', limit)
  if (offset !== undefined) params.set('offset', offset)

  const query = params.toString()
  return apiRequest(`/api/tasks${query ? `?${query}` : ''}`, { timeoutMs })
}

export function getTask(id, { timeoutMs } = {}) {
  return apiRequest(`/api/tasks/${encodeURIComponent(id)}`, { timeoutMs })
}

export function validateTask(task, { timeoutMs } = {}) {
  return apiRequest('/api/tasks/validate', {
    method: 'POST',
    body: JSON.stringify(task),
    timeoutMs,
  })
}

export function getStats({ timeoutMs } = {}) {
  return apiRequest('/api/stats', { timeoutMs })
}

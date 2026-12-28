const key = 'taskflow.session'

export const session = {
  get: () => sessionStorage.getItem(key),
  set: value => sessionStorage.setItem(key, value),
  clear: () => sessionStorage.removeItem(key),
}

export async function api(path, method = 'GET', data, expectedToken) {
  const authForm = path === '/auth/login' || path === '/auth/register'
  const token = authForm ? null : session.get()
  if (expectedToken !== undefined && expectedToken !== token) {
    throw new Error('Сесію змінено. Спробуйте знову у своєму акаунті.')
  }
  const headers = { Accept: 'application/json' }
  if (data !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = 'Bearer ' + token

  let response
  try {
    response = await fetch('/api' + path, {
      method,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    })
  } catch {
    throw new Error('Немає зв’язку з API. Перевірте з’єднання та повторіть спробу.')
  }

  // Запізніла відповідь від попередньої сесії не повинна вимикати нову.
  if (response.status === 401 && token && token === session.get()) {
    session.clear()
    window.dispatchEvent(new Event('taskflow:unauthorized'))
  }

  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('Сервер повернув несподівану відповідь. Перевірте /api/health.')
  }
  if (!response.ok) {
    let message = result.error ?? 'Не вдалося виконати запит.'
    const retry = Number(response.headers.get('Retry-After'))
    if (response.status === 429 && retry > 0) {
      message = 'Забагато спроб входу. Спробуйте через ' + Math.ceil(retry / 60) + ' хв.'
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return result
}

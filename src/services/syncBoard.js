import { readBoard, settle } from './boardDb.js'
import { api, session } from './secureApi.js'

export async function syncBoard(owner, token) {
  if (!navigator.locks) {
    throw new Error('Відкрийте дошку в Chrome або Edge через HTTPS чи на локальній адресі.')
  }
  await navigator.locks.request(`taskflow-board-${owner}`, async () => {
    if (!token || token !== session.get()) return
    const { pending } = await readBoard(owner)
    const decisions = []
    for (const edit of pending) {
      if (edit.issue) continue
      try {
        await api(`/tasks/${encodeURIComponent(edit.taskId)}/status`, 'PATCH', {
          status: edit.status, version: edit.version,
        }, token)
        decisions.push({ edit })
      } catch (error) {
        if (error.status === 409) {
          decisions.push({
            edit, issueStatus: error.status,
            issue: { kind: 'conflict', text: 'Статус змінився в іншому вікні або на пристрої.' },
          })
        } else if (error.status === 404) {
          decisions.push({
            edit, issueStatus: error.status,
            issue: { kind: 'missing', text: 'Завдання більше недоступне.' },
          })
        } else throw error
      }
    }
    const rows = await api('/tasks', 'GET', undefined, token)
    const cards = rows.map(({ id, title, status, status_version }) => ({ id, title, status, status_version }))
    if (token === session.get()) await settle(owner, decisions, cards)
  })
}

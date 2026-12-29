import { openDB } from 'idb'

const databaseName = 'taskflow-board-v12'
let connection

function db() {
  connection ??= openDB(databaseName, 1, {
    upgrade(database) {
      database.createObjectStore('snapshots', { keyPath: 'owner' })
      database.createObjectStore('outbox', { keyPath: ['owner', 'taskId'] })
        .createIndex('owner', 'owner')
    },
  }).catch(error => {
    connection = undefined
    throw error
  })
  return connection
}

export async function readBoard(owner) {
  const tx = (await db()).transaction(['snapshots', 'outbox'], 'readonly')
  const [snapshot, pending] = await Promise.all([
    tx.objectStore('snapshots').get(owner),
    tx.objectStore('outbox').index('owner').getAll(owner),
    tx.done,
  ])
  return { cards: snapshot?.cards ?? [], pending }
}

export async function enqueue(owner, card, status) {
  await (await db()).add('outbox', {
    owner, taskId: card.id, title: card.title,
    status, version: card.status_version, operationId: crypto.randomUUID(),
  })
}

export async function settle(owner, decisions, cards) {
  const tx = (await db()).transaction(['snapshots', 'outbox'], 'readwrite')
  const outbox = tx.objectStore('outbox')
  async function write() {
    await tx.objectStore('snapshots').put({ owner, cards })
    for (const { edit, issue, issueStatus } of decisions) {
      const key = [owner, edit.taskId]
      const current = await outbox.get(key)
      // Не застосовуємо стару відповідь до іншої операції з тим самим ключем.
      if (current?.operationId !== edit.operationId) continue
      if (issue) await outbox.put({ ...current, issueStatus, issue })
      else await outbox.delete(key)
    }
  }
  await Promise.all([write(), tx.done])
}

export async function discardIssue(owner, edit) {
  const tx = (await db()).transaction('outbox', 'readwrite')
  async function remove() {
    const key = [owner, edit.taskId]
    const current = await tx.store.get(key)
    if (current?.operationId === edit.operationId && current.issue) await tx.store.delete(key)
  }
  await Promise.all([remove(), tx.done])
}

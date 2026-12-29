import test from 'node:test'
import assert from 'node:assert/strict'
import { isStatusConflict } from '../src/services/statusConflict.js'

const legacy = 'Статус змінився в іншій вкладці.'
const counts = pending => [pending.length, pending.filter(isStatusConflict).length]

test('only numeric HTTP 409 marks a new conflict', () => {
  assert.equal(isStatusConflict({ issueStatus: 409 }), true)
  assert.equal(isStatusConflict({ issueStatus: 404, issue: legacy }), false)
  assert.equal(isStatusConflict({ issueStatus: '409' }), false)
})

test('recognizes legacy text and TaskFlow issue objects without a status code', () => {
  assert.equal(isStatusConflict({ issue: legacy }), true)
  assert.equal(isStatusConflict({ issue: { kind: 'conflict', text: 'Статус змінився в іншому вікні або на пристрої.' } }), true)
  assert.equal(isStatusConflict({ issue: { kind: 'missing' } }), false)
  assert.equal(isStatusConflict({ issue: 'Завдання більше недоступне.' }), false)
})

test('two offline edits are pending before the server detects conflicts', () => {
  const pending = [{ taskId: 'a', version: 0 }, { taskId: 'b', version: 0 }]
  assert.deepEqual(counts(pending), [2, 0])
  assert.deepEqual(counts(pending.map(edit => ({ ...edit, issueStatus: 409 }))), [2, 2])
})

test('accepting each server state reduces the conflict count', () => {
  const first = { taskId: 'a', issueStatus: 409 }
  const second = { taskId: 'b', issue: legacy }
  const missing = { taskId: 'c', issueStatus: 404 }

  assert.deepEqual(counts([first, second]), [2, 2])
  assert.deepEqual(counts([second]), [1, 1])
  assert.deepEqual(counts([]), [0, 0])
  assert.deepEqual(counts([missing]), [1, 0])
})

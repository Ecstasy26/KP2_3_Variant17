const legacyConflict = 'Статус змінився в іншій вкладці.'

export function isStatusConflict(edit) {
  if (edit.issueStatus !== undefined) return edit.issueStatus === 409
  // У методичці старий запис має текст, у попередній версії TaskFlow — об’єкт із kind.
  return edit.issue === legacyConflict || edit.issue?.kind === 'conflict'
}

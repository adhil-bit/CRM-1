// Rules shared by the demo storage and the Cloudflare API, so both behave the same.
import { ENTITIES, SECTIONS, clean, today, validate } from './schema.js'

// Which sections let someone read a table. Changing it always needs "edit" on the table's own section.
export const READERS = {
  clients: ['clients', 'projects', 'reports'],
  projects: ['projects', 'tasks', 'visits', 'materials', 'finance', 'reports'],
  tasks: ['tasks', 'projects', 'reports'],
  visits: ['visits', 'projects'],
  suppliers: ['suppliers', 'materials', 'finance', 'reports'],
  materials: ['materials', 'suppliers', 'finance', 'reports'],
  finance: ['finance', 'reports'],
  payroll: ['payroll', 'finance', 'reports'],
  advances: ['payroll', 'finance', 'reports'],
  salaries: ['payroll'],
}
export const can = (me, section, need = 'view') => !!me?.active && (!!me.admin || me.access?.[section] === 'edit' || (need === 'view' && me.access?.[section] === 'view'))
export const isMember = (me) => !!me?.active && (!!me.admin || Object.values(me.access || {}).some((v) => v === 'view' || v === 'edit'))
export const canRead = (me, table) => table === 'team' || table === 'project_types' ? isMember(me) : (READERS[table] || []).some((s) => can(me, s))
export const canWrite = (me, table) => table === 'team' ? !!me?.active && !!me.admin : can(me, ENTITIES[table]?.section, 'edit')

/** Checks and tidies a new record or a change to one. Throws a readable error when something is wrong. */
export function prepare(entity, before, patch, salary) {
  const known = [...ENTITIES[entity].fields.map((x) => x.k), ...(entity === 'team' ? ['active', 'admin', 'role', 'access'] : [])]
  const merged = { ...before }
  for (const k of known) if (Object.hasOwn(patch, k)) merged[k] = patch[k]
  const bad = Object.values(validate(entity, merged))[0]
  if (bad) throw new Error(bad)
  const row = clean(entity, merged)
  for (const x of ENTITIES[entity].fields) {
    if (x.t === 'refs') row[x.k] = [...new Set((Array.isArray(row[x.k]) ? row[x.k] : []).map(String))].slice(0, 200)
    else if (x.t === 'bool') row[x.k] = !!row[x.k]
    else if (row[x.k] !== null && typeof row[x.k] === 'object') throw new Error(`Check the ${x.label.toLowerCase()}.`)
  }
  if (entity === 'payroll') {
    row.basic ??= salary?.basic ?? 0
    row.allowances ??= salary?.allowances ?? 0
    if (row.paid > 0 && !row.date) row.date = today()
  }
  if (entity === 'team') {
    row.active = merged.active ?? true
    row.admin = !!merged.admin
    row.role = merged.role ? String(merged.role).slice(0, 60) : null
    row.access = Object.fromEntries(SECTIONS.map(([k]) => [k, merged.access?.[k]]).filter(([, v]) => v === 'view' || v === 'edit'))
  }
  return row
}
export const LOGGED = ['clients', 'projects', 'tasks']
export const MESSAGES = {
  payrollTwice: 'This employee already has a payroll record for that month. Open that one instead.',
  salaryTwice: 'This employee already has a salary record. Open that one instead.',
  exists: 'That already exists.',
  history: 'This employee has salary history, so the record has to stay. Turn off their access instead.',
  lastAdmin: 'Keep at least one active admin.',
  gone: 'This record was deleted.',
}
export const MAX_FILE = 4 * 1024 * 1024

// Demo storage: everything stays in this browser.
import { TABLES } from './schema.js'
import { LOGGED, MESSAGES as M, prepare } from './rules.js'
import { sample } from './sample.js'

const KEY = 'studio-crm.v1'
let data = null
const files = new Map()
const empty = () => Object.fromEntries(TABLES.map((t) => [t, []]))
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* private mode or full: keep working in memory */ } }
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
const now = () => new Date().toISOString()

// What happens to linked records when something is deleted. Same as the database's foreign keys.
const LINKS = {
  clients: [['projects', 'client']], project_types: [['projects', 'type']],
  projects: [['tasks', 'project'], ['visits', 'project'], ['materials', 'project'], ['finance', 'project']],
  tasks: [['tasks', 'depends_on']], suppliers: [['materials', 'supplier'], ['finance', 'supplier']],
  team: [['clients', 'rep'], ['projects', 'manager'], ['tasks', 'assignee'], ['visits', 'assignee']],
}
function guard(table, row, id) {
  const other = (t, fn) => data[t].some((x) => x.id !== id && fn(x))
  if (table === 'payroll' && other('payroll', (p) => p.employee === row.employee && p.month === row.month)) throw new Error(M.payrollTwice)
  if (table === 'salaries' && other('salaries', (p) => p.employee === row.employee)) throw new Error(M.salaryTwice)
  if (table === 'project_types' && other('project_types', (p) => p.name.toLowerCase() === row.name.toLowerCase())) throw new Error(M.exists)
}
const lastAdmin = (r) => r?.admin && r.active && data.team.filter((t) => t.admin && t.active).length < 2
const salaryOf = (e) => data.salaries.find((s) => s.employee === e)

export const local = {
  mode: 'demo',
  async load() {
    if (!data) {
      try { data = JSON.parse(localStorage.getItem(KEY)) } catch { data = null }
      data = data ? { ...empty(), ...data } : { ...empty(), ...sample() }
      data.files = data.files.filter((f) => files.has(f.id))
    }
    return { me: data.team.find((t) => t.admin)?.id, db: structuredClone(data) }
  },
  async insert(table, values) {
    const row = prepare(table, null, values, salaryOf(values.employee))
    guard(table, row)
    const r = { id: uid(), created_at: now(), ...row }
    data[table].push(r); save()
    return structuredClone(r)
  },
  async update(table, id, patch) {
    const r = data[table].find((x) => x.id === id)
    if (!r) throw new Error(M.gone)
    const row = prepare(table, r, patch, salaryOf(patch.employee ?? r.employee))
    guard(table, row, id)
    if (table === 'team' && lastAdmin(r) && !(row.admin && row.active)) throw new Error(M.lastAdmin)
    if (LOGGED.includes(table) && row.status !== r.status) data.events.push({ id: uid(), created_at: now(), tbl: table, record_id: id, title: row.name || row.title, old_status: r.status, new_status: row.status })
    Object.assign(r, row); save()
    return structuredClone(r)
  },
  async remove(table, id) {
    if (table === 'team') {
      if (['payroll', 'salaries', 'advances'].some((t) => data[t].some((x) => x.employee === id))) throw new Error(M.history)
      if (lastAdmin(data.team.find((t) => t.id === id))) throw new Error(M.lastAdmin)
      for (const t of data.tasks) t.others = (t.others || []).filter((x) => x !== id)
      for (const p of data.projects) p.members = (p.members || []).filter((x) => x !== id)
    }
    for (const [t, k] of LINKS[table] || []) for (const r of data[t]) if (r[k] === id) r[k] = null
    data.files = data.files.filter((f) => !(f.tbl === table && f.record_id === id))
    data[table] = data[table].filter((x) => x.id !== id); save()
  },
  async upload(tbl, record_id, file) {
    const r = { id: uid(), created_at: now(), tbl, record_id, name: file.name, size: file.size }
    files.set(r.id, file); data.files.push(r); save()
    return { ...r }
  },
  async fileUrl(f) { return URL.createObjectURL(files.get(f.id)) },
  async removeFile(f) { files.delete(f.id); data.files = data.files.filter((x) => x.id !== f.id); save() },
  reset(kind) {
    files.clear(); data = { ...empty(), ...sample() }
    if (kind === 'empty') data = { ...empty(), team: [{ ...data.team[0], name: 'You', email: null, phone: null, designation: 'Owner', department: null, joined: null }] }
    save()
  },
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ENTITIES } from './lib/schema.js'
import { can as allowed } from './lib/rules.js'
import { local } from './lib/local.js'
import { api } from './lib/api.js'
import { materialCost, payrollRow, progress } from './lib/calc.js'
import { shareUrl } from './lib/places.js'
import * as F from './lib/format.js'

export const STUDIO = __STUDIO__
export const adapter = __DEMO__ ? local : api
const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export function Store({ children, fallback }) {
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const [toasts, setToasts] = useState([])
  const [form, setForm] = useState(null)
  const [question, setQuestion] = useState(null)
  const seq = useRef(0)

  const toast = useCallback((text, bad) => {
    const id = Math.random()
    setToasts((t) => [...t.slice(-2), { id, text, bad }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 8000 : 3500)
  }, [])
  const refresh = useCallback(async () => {
    const mine = ++seq.current
    try {
      const next = await adapter.load()
      if (mine === seq.current) { setState(next); setError(null) } // a newer load or save wins
    } catch (e) {
      if (e.status === 401 || e.status === 403) { setState(null); setForm(null); setError(e) }
      throw e
    }
  }, [])
  const start = useCallback(() => { setError(null); refresh().catch(setError) }, [refresh])
  useEffect(() => { start() }, [start])
  const loaded = !!state
  useEffect(() => {
    if (adapter.mode !== 'live' || !loaded) return
    const again = () => { if (document.visibilityState === 'visible') refresh().catch(() => {}) } // picks up colleagues' changes
    const t = setInterval(again, 60000)
    document.addEventListener('visibilitychange', again)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', again) }
  }, [refresh, loaded])

  const value = useMemo(() => {
    if (!state) return null
    const { db } = state, me = db.team.find((t) => t.id === state.me)
    const maps = {}
    const get = (table, id) => id ? (maps[table] ??= new Map(db[table].map((r) => [r.id, r]))).get(id) : undefined
    const change = (fn) => { seq.current++; setState((o) => o && ({ ...o, db: { ...o.db, ...fn(o.db) } })) }
    const put = (table, row) => change((d) => ({ [table]: d[table].some((x) => x.id === row.id) ? d[table].map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [...d[table], row] }))
    return {
      db, me, get, toast, refresh, form, setForm, question, mode: adapter.mode,
      can: (section, need) => allowed(me, section, need),
      nameOf: (table, id) => { const r = get(table, id); return r ? r.name || r.title || r.purpose : '' },
      ask: (q) => new Promise((done) => setQuestion({ ...q, done: (v) => { setQuestion(null); done(v) } })),
      async save(entity, id, values) {
        const before = id && get(entity, id)?.status
        const out = id ? await adapter.update(entity, id, values) : await adapter.insert(entity, values)
        put(entity, out)
        if (id && out.status !== before) refresh().catch(() => {}) // brings in the new history line
        return out
      },
      async remove(entity, row) { await adapter.remove(entity, row.id); await refresh() },
      async addFile(entity, id, file) { put('files', await adapter.upload(entity, id, file)) },
      async dropFile(x) { await adapter.removeFile(x); change((d) => ({ files: d.files.filter((y) => y.id !== x.id) })) },
      async reset(kind) { adapter.reset(kind); await refresh() },
      async signOut() { await adapter.signOut(); setState(null); setForm(null); setError(Object.assign(new Error(''), { status: 401 })) },
    }
  }, [state, form, question, toast, refresh])

  if (!value) return fallback(error, start)
  return <Ctx.Provider value={value}>{children}<div className="toasts" role="status">{toasts.map((t) => <p key={t.id} className={t.bad ? 'bad' : ''}>{t.text}</p>)}</div></Ctx.Provider>
}

export function fieldOf(entity, k) {
  const e = ENTITIES[entity]
  return e.computed?.[k] ? { k, ...e.computed[k] } : e.fields.find((x) => x.k === k) || { k, label: k === 'role' ? 'Role' : k, t: 'text' }
}
/** Raw value for sorting and export: names in place of ids, numbers as numbers. */
export function valueOf(s, entity, row, k) {
  if (entity === 'materials' && k === 'cost') return materialCost(row)
  if (entity === 'projects' && k === 'progress') return progress(s.db, row)
  if (entity === 'payroll' && ['gross', 'net', 'state'].includes(k)) return payrollRow(s.db, row)[k]
  if (entity === 'team' && k === 'role') return row.admin ? 'Admin' : row.role || ''
  const x = fieldOf(entity, k), v = row[k]
  if (x.t === 'ref') return s.nameOf(x.ref, v)
  if (x.t === 'refs') return (v || []).map((id) => s.nameOf(x.ref, id)).filter(Boolean).join(', ')
  if (x.t === 'place') return shareUrl(v)
  if (x.t === 'bool') return v ? 'Yes' : 'No'
  if (x.t === 'money' || x.t === 'num') return v === null || v === undefined ? null : Number(v)
  return v ?? ''
}
export function show(t, v) {
  if (v === null || v === undefined || v === '') return ''
  return t === 'money' ? F.money(v) : t === 'num' ? F.num(v) : t === 'date' ? F.date(v) : t === 'month' ? F.month(v) : t === 'pct' ? `${v}%` : String(v)
}
export const isNumber = (t) => t === 'money' || t === 'num'

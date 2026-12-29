// All money and date rules. Pure functions, covered by test/calc.test.mjs.
import { today, addDays, CLOSED } from './schema.js'

const n = (v) => Number(v) || 0
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100
export const sum = (list, fn) => r2(list.reduce((a, x) => a + n(fn(x)), 0))
const day = (r) => r.date || (r.created_at ? today(new Date(r.created_at)) : '')

export const RANGES = [
  ['all', 'All time'], ['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['prev', 'Previous month'],
  ['m3', 'Last 3 months'], ['m6', 'Last 6 months'], ['year', 'This year'], ['lyear', 'Previous year'], ['custom', 'Custom range'],
]
export function rangeOf(key, custom = {}, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth()
  const mk = (a, b) => ({ from: today(a), to: today(b) })
  const end = (k) => new Date(y, m + k + 1, 0)
  switch (key) {
    case 'today': return mk(now, now)
    case 'week': { const s = new Date(y, m, now.getDate() - ((now.getDay() + 6) % 7)); return mk(s, new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6)) }
    case 'month': return mk(new Date(y, m, 1), end(0))
    case 'prev': return mk(new Date(y, m - 1, 1), end(-1))
    case 'm3': return mk(new Date(y, m - 2, 1), end(0))
    case 'm6': return mk(new Date(y, m - 5, 1), end(0))
    case 'year': return mk(new Date(y, 0, 1), new Date(y, 11, 31))
    case 'lyear': return mk(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31))
    case 'custom': return { from: custom.from || '', to: custom.to || '' }
    default: return { from: '', to: '' }
  }
}
export const inRange = (d, { from, to } = {}) => (!from && !to) || (!!d && (!from || d >= from) && (!to || d <= to))

export const materialCost = (m) => r2(n(m.qty) * n(m.unit_price))
export const isIncome = (e) => e.type === 'Payment received' && e.status === 'Paid'
export const isExpense = (e) => !!e.type && !e.type.startsWith('Payment')
export const expenseCategory = (e) => e.type === 'Labour cost' ? 'Labour' : e.type === 'Material cost' ? 'Material' : e.category || 'Miscellaneous'

/** Every cost outside salaries, as one flat list: purchases from Materials plus expense entries from Finance. */
export function costs(db, range) {
  return [
    ...db.materials.filter((m) => materialCost(m) > 0).map((m) => ({ id: m.id, table: 'materials', name: m.name, project: m.project, supplier: m.supplier, category: 'Material', amount: materialCost(m), date: day(m), status: m.paid, purchase: true })),
    ...db.finance.filter(isExpense).map((e) => ({ id: e.id, table: 'finance', name: e.description, project: e.project, supplier: e.supplier, category: expenseCategory(e), amount: n(e.amount), date: day(e), status: e.status, purchase: false })),
  ].filter((x) => inRange(x.date, range))
}
export const income = (db, range) => db.finance.filter((e) => isIncome(e) && inRange(day(e), range))

/** Cash that left for staff: payroll paid plus advances given. Recovered advances are already off the net pay. */
export function salaryOutflow(db, range) {
  return [
    ...db.payroll.filter((p) => n(p.paid) > 0).map((p) => ({ date: p.date || `${p.month}-01`, amount: n(p.paid), employee: p.employee })),
    ...db.advances.map((a) => ({ date: day(a), amount: n(a.amount), employee: a.employee })),
  ].filter((x) => inRange(x.date, range))
}

export function totals(db, range) {
  const c = costs(db, range)
  const received = sum(income(db, range), (e) => e.amount)
  const materials = sum(c.filter((x) => x.purchase), (x) => x.amount)
  const other = sum(c.filter((x) => !x.purchase), (x) => x.amount)
  const salaries = sum(salaryOutflow(db, range), (x) => x.amount)
  return {
    received, materials, other, salaries, spent: r2(materials + other),
    profit: r2(received - materials - other - salaries),
    pending: sum(db.projects, (p) => pendingFrom(db, p)),
    unpaid: sum(c.filter((x) => x.status === 'Pending'), (x) => x.amount),
  }
}
export function pendingFrom(db, p) {
  if (p.status === 'Cancelled') return 0
  return Math.max(0, r2(n(p.quoted) - sum(income(db).filter((e) => e.project === p.id), (e) => e.amount)))
}

export function projectMoney(db, p, range) {
  const mine = costs(db, range).filter((x) => x.project === p.id)
  const by = (cat) => sum(mine.filter((x) => x.category === cat), (x) => x.amount)
  const received = sum(income(db, range).filter((e) => e.project === p.id), (e) => e.amount)
  const total = sum(mine, (x) => x.amount)
  const r = { quoted: n(p.quoted), received, pending: pendingFrom(db, p), materials: by('Material'), labour: by('Labour'), transport: by('Transportation'), installation: by('Installation'), total, budget: n(p.budget), profit: r2(received - total) }
  r.other = r2(total - r.materials - r.labour - r.transport - r.installation)
  r.over = r.budget > 0 && sum(costs(db).filter((x) => x.project === p.id), (x) => x.amount) > r.budget
  return r
}

export function progress(db, p) {
  if (p.status === 'Completed') return 100
  const t = db.tasks.filter((x) => x.project === p.id)
  return t.length ? Math.round(t.reduce((a, x) => a + (x.status === 'Completed' ? 100 : n(x.progress)), 0) / t.length) : 0
}
export const isActive = (p) => !CLOSED.includes(p.status) && p.status !== 'On Hold'
export const isOpen = (t) => t.status !== 'Completed'
export const isOverdue = (t, now = today()) => isOpen(t) && !!t.due && t.due < now

/** late, soon (due within 7 days) or fine */
export function health(db, p, now = today()) {
  if ((p.due && p.due < now) || db.tasks.some((t) => t.project === p.id && isOverdue(t, now))) return 'late'
  if (p.due && p.due <= addDays(now, 7)) return 'soon'
  return 'fine'
}

export function payrollRow(db, p) {
  const rec = db.salaries.find((s) => s.employee === p.employee)
  const basic = p.basic ?? rec?.basic ?? 0, allowances = p.allowances ?? rec?.allowances ?? 0
  const gross = r2(n(basic) + n(allowances) + n(p.bonus))
  const net = r2(gross - n(p.recovered) - n(p.deductions))
  const paid = n(p.paid)
  return { gross, net, paid, pending: Math.max(0, r2(net - paid)), state: paid >= net ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Pending' }
}
export function advanceLeft(db, employee) {
  return Math.max(0, r2(sum(db.advances.filter((a) => a.employee === employee), (a) => a.amount) - sum(db.payroll.filter((p) => p.employee === employee), (p) => p.recovered)))
}
/** New payroll rows for a month: one per salary record that has none yet. Outstanding advances come off the pay. */
export function generatePayroll(db, month) {
  return db.salaries
    .filter((s) => !db.payroll.some((p) => p.employee === s.employee && p.month === month))
    .map((s) => ({
      employee: s.employee, month, basic: n(s.basic), allowances: n(s.allowances), bonus: 0, deductions: 0, paid: 0, date: null, method: s.method || null,
      recovered: Math.min(advanceLeft(db, s.employee), n(s.basic) + n(s.allowances)),
    }))
}
export function payrollSummary(db, by) {
  const g = {}
  for (const p of db.payroll) {
    const k = by === 'year' ? p.month.slice(0, 4) : p.month, x = payrollRow(db, p)
    const o = (g[k] ??= { period: k, net: 0, paid: 0, pending: 0, deductions: 0, recovered: 0 })
    o.net = r2(o.net + x.net); o.paid = r2(o.paid + x.paid); o.pending = r2(o.pending + x.pending)
    o.deductions = r2(o.deductions + n(p.deductions)); o.recovered = r2(o.recovered + n(p.recovered))
  }
  return Object.values(g).sort((a, b) => b.period.localeCompare(a.period))
}

export function periods(db, range, by = 'month') {
  const len = by === 'year' ? 4 : 7, g = {}
  const at = (d) => (g[(d || '').slice(0, len) || 'No date'] ??= { period: (d || '').slice(0, len) || 'No date', received: 0, spent: 0, salaries: 0 })
  for (const e of income(db, range)) at(day(e)).received += n(e.amount)
  for (const c of costs(db, range)) at(c.date).spent += c.amount
  for (const s of salaryOutflow(db, range)) at(s.date).salaries += s.amount
  return Object.values(g).map((x) => ({ ...x, received: r2(x.received), spent: r2(x.spent), salaries: r2(x.salaries), out: r2(x.spent + x.salaries), profit: r2(x.received - x.spent - x.salaries) })).sort((a, b) => a.period.localeCompare(b.period))
}
export function lastMonths(db, count, now = new Date()) {
  const have = Object.fromEntries(periods(db).map((p) => [p.period, p]))
  return Array.from({ length: count }, (_, i) => {
    const k = today(new Date(now.getFullYear(), now.getMonth() - count + 1 + i, 1)).slice(0, 7)
    return have[k] || { period: k, received: 0, spent: 0, salaries: 0, out: 0, profit: 0 }
  })
}
export const countBy = (list, fn) => Object.entries(list.reduce((a, x) => { const k = fn(x) || 'Not set'; a[k] = (a[k] || 0) + 1; return a }, {})).sort((a, b) => b[1] - a[1])
export function taskStats(tasks) {
  return { assigned: tasks.length, completed: tasks.filter((t) => !isOpen(t)).length, pending: tasks.filter(isOpen).length, overdue: tasks.filter((t) => isOverdue(t)).length }
}
export const worksOn = (t, id) => t.assignee === id || (t.others || []).includes(id)

/** Lays rooms out so each one's area matches its weight (squarified treemap). */
export function floorPlan(items, w, h) {
  const total = items.reduce((a, x) => a + x.weight, 0)
  if (!total || w <= 0 || h <= 0) return []
  const rest = [...items].sort((a, b) => b.weight - a.weight).map((x) => ({ ...x, area: (x.weight / total) * w * h }))
  const out = []
  let x = 0, y = 0
  const worst = (row, side) => { const s = row.reduce((a, r) => a + r.area, 0), hi = Math.max(...row.map((r) => r.area)), lo = Math.min(...row.map((r) => r.area)); return Math.max((side * side * hi) / (s * s), (s * s) / (side * side * lo)) }
  while (rest.length) {
    const side = Math.min(w, h), row = [rest.shift()]
    while (rest.length && worst([...row, rest[0]], side) <= worst(row, side)) row.push(rest.shift())
    const thick = row.reduce((a, r) => a + r.area, 0) / side
    let at = 0
    for (const r of row) {
      const len = r.area / thick
      out.push(w >= h ? { ...r, x, y: y + at, w: thick, h: len } : { ...r, x: x + at, y, w: len, h: thick })
      at += len
    }
    if (w >= h) { x += thick; w -= thick } else { y += thick; h -= thick }
  }
  return out
}

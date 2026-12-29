import { useMemo, useState } from 'react'
import { LuPrinter } from 'react-icons/lu'
import { EXPENSE_CATEGORY } from '../lib/schema.js'
import * as C from '../lib/calc.js'
import * as F from '../lib/format.js'
import { STUDIO, isNumber, useStore } from '../store.jsx'
import { PageHead } from '../ui/kit.jsx'
import { ExportButtons, Grid } from '../ui/Table.jsx'
import { RangePicker } from './Dashboard.jsx'

const T = (label) => ({ label, t: 'text' }), M = (label) => ({ label, t: 'money' }), N = (label) => ({ label, t: 'num' }), D = (label) => ({ label, t: 'date' }), S = (label) => ({ label, t: 'status' })
const byPeriod = (by) => (db, r) => ({ cols: [T('Period'), M('Received'), M('Project costs'), M('Salaries'), M('Net profit')], rows: C.periods(db, r, by).reverse().map((p) => [by === 'year' ? p.period : F.month(p.period), p.received, p.spent, p.salaries, p.profit]) })
// Each report: name, the filters it uses, and how to build it.
const REPORTS = {
  project: ['Project profitability', ['client', 'project', 'type', 'pstatus'], (db, r, f, s) => ({
    cols: [T('Project'), T('Client'), T('Type'), S('Status'), M('Quoted'), M('Received'), M('Pending now'), M('Materials'), M('Labour'), M('Transportation'), M('Installation'), M('Other'), M('Total expenses'), M('Budget'), T('Over budget'), M('Net profit')],
    rows: db.projects.filter(f.project).map((p) => { const m = C.projectMoney(db, p, r); return [p.name, s.nameOf('clients', p.client), s.nameOf('project_types', p.type), p.status, m.quoted, m.received, m.pending, m.materials, m.labour, m.transport, m.installation, m.other, m.total, m.budget, m.over ? 'Yes' : 'No', m.profit] }),
  })],
  client: ['Client summary', ['client'], (db, r, f) => ({
    cols: [T('Client'), T('Phone'), S('Status'), N('Projects'), M('Quoted'), M('Received'), M('Pending now')],
    rows: db.clients.filter(f.client).map((c) => { const m = db.projects.filter((p) => p.client === c.id).map((p) => C.projectMoney(db, p, r)); return [c.name, c.phone || '', c.status, m.length, C.sum(m, (x) => x.quoted), C.sum(m, (x) => x.received), C.sum(m, (x) => x.pending)] }),
  })],
  month: ['Monthly performance', [], byPeriod('month')],
  year: ['Yearly performance', [], byPeriod('year')],
  income: ['Client payments', ['client', 'project', 'paid'], (db, r, f, s) => ({
    cols: [D('Date'), T('Description'), T('Project'), T('Client'), T('Payment type'), T('Method'), T('Reference'), S('Status'), M('Amount')],
    rows: db.finance.filter((e) => e.type?.startsWith('Payment') && C.inRange(e.date, r) && f.byProject(e.project) && f.paid(e.status)).sort(newest).map((e) => { const p = s.get('projects', e.project); return [e.date, e.description, p?.name || '', s.nameOf('clients', p?.client), e.pay_type || e.type, e.method || '', e.reference || '', e.status, e.amount] }),
  })],
  expense: ['Expenses and purchases', ['client', 'project', 'category', 'supplier', 'paid'], (db, r, f, s) => ({
    cols: [D('Date'), T('Description'), T('Project'), T('Category'), T('Supplier'), S('Status'), M('Amount')],
    rows: C.costs(db, r).filter((c) => f.byProject(c.project) && f.category(c.category) && f.supplier(c.supplier) && f.paid(c.status)).sort(newest).map((c) => [c.date, c.name, s.nameOf('projects', c.project), c.category, s.nameOf('suppliers', c.supplier), c.status, c.amount]),
  })],
  tasks: ['Employee tasks', ['employee', 'client', 'project'], (db, r, f, s) => ({
    cols: [T('Task'), T('Project'), T('Assigned to'), S('Priority'), D('Due'), S('Status'), { label: 'Progress', t: 'pct' }, T('Overdue')],
    rows: db.tasks.filter((t) => f.works(t) && f.byProject(t.project) && C.inRange(t.due || t.created_at.slice(0, 10), r)).map((t) => [t.title, s.nameOf('projects', t.project), [t.assignee, ...(t.others || [])].map((i) => s.nameOf('team', i)).filter(Boolean).join(', '), t.priority, t.due || '', t.status, Number(t.progress) || 0, C.isOverdue(t) ? 'Yes' : 'No']),
  })],
  payroll: ['Payroll', ['employee', 'salary'], (db, r, f, s) => ({
    cols: [T('Employee'), T('Month'), M('Gross'), M('Advance recovered'), M('Deductions'), M('Net payable'), M('Paid'), M('Pending'), S('Status')],
    rows: db.payroll.map((p) => [p, C.payrollRow(db, p)]).filter(([p, x]) => f.employee(p.employee) && f.salary(x.state) && (!r.from || `${p.month}-31` >= r.from) && (!r.to || `${p.month}-01` <= r.to)).sort((a, b) => b[0].month.localeCompare(a[0].month)).map(([p, x]) => [s.nameOf('team', p.employee), F.month(p.month), x.gross, Number(p.recovered) || 0, Number(p.deductions) || 0, x.net, x.paid, x.pending, x.state]),
  })],
}
const newest = (a, b) => (b.date || '').localeCompare(a.date || '')

export default function Reports() {
  const s = useStore(), { db } = s
  const [key, setKey] = useState('project'), [r, setR] = useState({ key: 'all' }), [v, setV] = useState({})
  const [title, uses, build] = REPORTS[key]
  const pick = (k) => (uses.includes(k) ? v[k] || '' : '')
  const range = C.rangeOf(r.key, r)
  const { cols, rows } = useMemo(() => {
    const is = (k) => (x) => !pick(k) || x === pick(k)
    const project = (p) => (!pick('client') || p?.client === pick('client')) && (!pick('project') || p?.id === pick('project')) && (!pick('type') || p?.type === pick('type')) && (!pick('pstatus') || p?.status === pick('pstatus'))
    const f = { project, client: (c) => is('client')(c.id), byProject: (id) => (!pick('client') && !pick('project')) || project(s.get('projects', id)), category: is('category'), supplier: is('supplier'), paid: is('paid'), salary: is('salary'), employee: is('employee'), works: (t) => !pick('employee') || C.worksOn(t, pick('employee')) }
    return build(db, range, f, s)
  }, [db, key, r, v])
  const people = (t) => db[t].map((x) => [x.id, x.name])
  const words = (l) => l.map((x) => [x, x])
  const FILTERS = {
    client: ['All clients', people('clients')], project: ['All projects', people('projects')], type: ['All types', people('project_types')], pstatus: ['All project statuses', words([...new Set(db.projects.map((p) => p.status))])],
    category: ['All expense categories', words(EXPENSE_CATEGORY)], supplier: ['All suppliers', people('suppliers')], employee: ['All employees', people('team')], paid: ['Any payment status', words(['Paid', 'Pending'])], salary: ['Any payment status', words(['Paid', 'Partially Paid', 'Pending'])],
  }
  const foot = rows.length > 1 && cols.some((c) => c.t === 'money') ? cols.map((c, i) => (i === 0 ? 'Total' : isNumber(c.t) ? C.sum(rows, (x) => x[i]) : '')) : null
  const period = r.key === 'custom' ? `${F.date(range.from) || 'Start'} to ${F.date(range.to) || 'today'}` : C.RANGES.find((x) => x[0] === r.key)[1]
  const print = () => window.claude?.use ? s.toast('Printing works in the live app, not in this preview.', true) : window.print()
  return <>
    <PageHead title={title} note={period}><ExportButtons name={title} cols={cols} rows={rows} /><button type="button" onClick={print}><LuPrinter aria-hidden />Print or save PDF</button></PageHead>
    <p className="printonly">{STUDIO}</p>
    <div className="toolbar filters">
      <select aria-label="Report" value={key} onChange={(e) => setKey(e.target.value)} className="strong">{Object.entries(REPORTS).map(([k, x]) => <option key={k} value={k}>{x[0]}</option>)}</select>
      <RangePicker value={r} onChange={setR} />
      {uses.map((k) => <select key={k} aria-label={FILTERS[k][0]} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })}><option value="">{FILTERS[k][0]}</option>{FILTERS[k][1].map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>)}
    </div>
    <div className="panel flush"><Grid key={key} cols={cols} rows={rows.map((c, i) => ({ id: i, cells: c }))} foot={foot} empty="Nothing matches this period and these filters." /></div>
  </>
}

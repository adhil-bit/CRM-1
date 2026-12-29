import { useMemo, useState } from 'react'
import { addDays, today } from '../lib/schema.js'
import * as C from '../lib/calc.js'
import * as F from '../lib/format.js'
import { useStore } from '../store.jsx'
import { Empty, PageHead, Panel, Status } from '../ui/kit.jsx'
import { Bars, Budgets, FloorPlan, MonthColumns } from '../ui/charts.jsx'

export function RangePicker({ value, onChange }) {
  return <div className="range">
    <select aria-label="Period" value={value.key} onChange={(e) => onChange({ ...value, key: e.target.value })}>{C.RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
    {value.key === 'custom' && <><input type="date" aria-label="From" value={value.from || ''} onChange={(e) => onChange({ ...value, from: e.target.value })} /><span>to</span><input type="date" aria-label="To" min={value.from} value={value.to || ''} onChange={(e) => onChange({ ...value, to: e.target.value })} /></>}
  </div>
}

export default function Dashboard() {
  const s = useStore(), { db } = s
  const [r, setR] = useState({ key: 'all' })
  const range = C.rangeOf(r.key, r), now = today()
  const money = s.can('finance') || s.can('reports')
  const t = useMemo(() => C.totals(db, range), [db, r])
  const active = db.projects.filter(C.isActive)
  const made = (x) => C.inRange(today(new Date(x.created_at)), range)
  const costs = C.costs(db, range)
  const perProject = (fn) => db.projects.map((p) => [p.name, fn(p)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 7)
  const budgets = db.projects.filter((p) => p.budget > 0 && C.isActive(p)).map((p) => ({ id: p.id, name: p.name, ...C.projectMoney(db, p) })).sort((a, b) => b.total / b.budget - a.total / a.budget).slice(0, 6)
  const open = (entity, row) => s.setForm({ entity, row })
  const openTasks = db.tasks.filter(C.isOpen)

  const due = [
    ...openTasks.filter((x) => x.due && x.due <= addDays(now, 7)).map((x) => ({ id: x.id, e: 'tasks', row: x, what: x.title, who: [s.nameOf('projects', x.project), s.nameOf('team', x.assignee)], at: x.due })),
    ...db.projects.filter((p) => C.isActive(p) && p.due && p.due <= addDays(now, 7)).map((p) => ({ id: p.id, e: 'projects', row: p, what: `${p.name} completion`, who: [p.status, s.nameOf('team', p.manager)], at: p.due })),
    ...db.visits.filter((v) => v.date >= now && v.date <= addDays(now, 7)).map((v) => ({ id: v.id, e: 'visits', row: v, what: v.purpose, who: ['Site visit', s.nameOf('projects', v.project)], at: v.date })),
  ].sort((a, b) => a.at.localeCompare(b.at))

  return (
    <>
      <PageHead title="Studio today" note={F.date(now)}><RangePicker value={r} onChange={setR} /></PageHead>
      <div className={money ? 'hero' : ''}>
        <Panel title="Projects on the floor" note={`${active.length} active`} className="planpanel">
          {active.length ? <FloorPlan projects={active} onOpen={(p) => open('projects', p)} /> : <Empty>No active projects. Add one in Projects and it appears here as a room.</Empty>}
        </Panel>
        {money && <Panel title="Money" note={C.RANGES.find((x) => x[0] === r.key)[1]} className="ledger">
          <dl>
            <div><dt>Received from clients</dt><dd>{F.money(t.received)}</dd></div>
            <div><dt>Material purchases</dt><dd>{F.money(-t.materials)}</dd></div>
            <div><dt>Other project expenses</dt><dd>{F.money(-t.other)}</dd></div>
            <div><dt>Salaries and advances</dt><dd>{F.money(-t.salaries)}</dd></div>
            <div className={`total ${t.profit < 0 ? 'loss' : ''}`}><dt>{t.profit < 0 ? 'Net loss' : 'Net profit'}</dt><dd>{F.money(t.profit)}</dd></div>
            <div className="later"><dt>Clients still owe you</dt><dd>{F.money(t.pending)}</dd></div>
            <div className="later"><dt>Bills you still have to pay</dt><dd>{F.money(t.unpaid)}</dd></div>
          </dl>
        </Panel>}
      </div>
      <ul className="counts">
        <li><b>{active.length}</b>Active projects now</li>
        <li><b>{db.projects.filter((p) => p.status === 'Completed' && C.inRange(p.finished || today(new Date(p.created_at)), range)).length}</b>Completed projects</li>
        <li><b>{db.projects.filter(made).length}</b>New projects</li>
        <li><b>{openTasks.length}</b>Pending tasks now</li>
        <li className={openTasks.some((x) => C.isOverdue(x)) ? 'late' : ''}><b>{openTasks.filter((x) => C.isOverdue(x)).length}</b>Overdue tasks</li>
      </ul>
      <div className="two">
        {money && <Panel title="Money in and out" note="Last 6 months"><MonthColumns data={C.lastMonths(db, 6)} /></Panel>}
        <Panel title="Overdue and next 7 days">
          {due.length ? <ul className="feed">{due.slice(0, 6).map((x) => <li key={x.id}><button type="button" onClick={() => open(x.e, x.row)}><span><b>{x.what}</b><small>{x.who.filter(Boolean).join(', ')}</small></span><em className={x.at < now ? 'late' : ''}>{x.at < now ? `Late, ${F.date(x.at)}` : x.at === now ? 'Today' : F.date(x.at)}</em></button></li>)}</ul> : <Empty>Nothing overdue and nothing due this week.</Empty>}
          {due.length > 6 && <p className="hint pad">{due.length - 6} more in Tasks and Site visits</p>}
        </Panel>
      </div>
      <div className="three">
        {money && <Panel title="Budget used"><Budgets data={budgets} /></Panel>}
        {money && <Panel title="Revenue by project"><Bars format={F.short} data={perProject((p) => C.projectMoney(db, p, range).received)} /></Panel>}
        {money && <Panel title="Material purchases by project"><Bars format={F.short} tone="c2" data={perProject((p) => C.sum(costs.filter((c) => c.purchase && c.project === p.id), (c) => c.amount))} /></Panel>}
        <Panel title="Projects by status"><Bars data={C.countBy(db.projects, (p) => p.status)} empty="No projects yet." /></Panel>
        <Panel title="Projects by type"><Bars data={C.countBy(db.projects, (p) => s.nameOf('project_types', p.type))} empty="No projects yet." /></Panel>
        <Panel title="Open tasks per person"><Bars data={db.team.map((e) => [e.name, openTasks.filter((x) => C.worksOn(x, e.id)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])} empty="No open tasks." /></Panel>
      </div>
      <Activity range={range} money={money} />
    </>
  )
}

function Activity({ range, money }) {
  const s = useStore(), { db } = s, [kind, setKind] = useState(''), [n, setN] = useState(8)
  const day = (x) => today(new Date(x.created_at))
  const list = [
    ...db.projects.map((p) => ({ k: 'New projects', id: `p${p.id}`, at: day(p), text: p.name, note: 'Project added' })),
    ...db.events.filter((e) => e.tbl !== 'tasks').map((e) => ({ k: 'Status changes', id: e.id, at: day(e), text: e.title, note: `Was ${e.old_status}`, status: e.new_status })),
    ...db.tasks.filter((t) => t.completed_on).map((t) => ({ k: 'Completed tasks', id: `t${t.id}`, at: t.completed_on, text: t.title, note: s.nameOf('projects', t.project), status: 'Completed' })),
    ...(money ? C.income(db).map((e) => ({ k: 'Client payments', id: `i${e.id}`, at: e.date, text: e.description, note: s.nameOf('projects', e.project), amount: e.amount })) : []),
    ...(money ? C.costs(db).map((c) => ({ k: c.purchase ? 'Material purchases' : 'Expenses', id: `c${c.id}`, at: c.date, text: c.name, note: s.nameOf('projects', c.project), amount: -c.amount })) : []),
  ].filter((x) => C.inRange(x.at, range) && (!kind || x.k === kind)).sort((a, b) => b.at.localeCompare(a.at))
  const kinds = ['New projects', 'Status changes', 'Completed tasks', ...(money ? ['Client payments', 'Expenses', 'Material purchases'] : [])]
  return (
    <Panel title="Recent activity" action={<select aria-label="Show" value={kind} onChange={(e) => { setKind(e.target.value); setN(8) }}><option value="">Everything</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>}>
      {list.length ? <ul className="feed plain">{list.slice(0, n).map((x) => <li key={x.id}><time>{F.date(x.at)}</time><span><b>{x.text}</b><small>{x.note}</small></span>{x.status ? <Status v={x.status} /> : x.amount !== undefined ? <em>{F.money(x.amount)}</em> : null}</li>)}</ul> : <Empty>Nothing in this period.</Empty>}
      {list.length > n && <button type="button" className="more" onClick={() => setN(n + 20)}>Show more</button>}
    </Panel>
  )
}

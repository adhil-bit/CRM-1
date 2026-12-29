import { useState } from 'react'
import { LuCopy, LuPlus, LuTrash2 } from 'react-icons/lu'
import { ROLES, SECTIONS, TASK_STATUS, today } from '../lib/schema.js'
import * as C from '../lib/calc.js'
import * as F from '../lib/format.js'
import { adapter, useStore } from '../store.jsx'
import { Empty, PageHead, Panel, Status, Tabs, useBusy } from '../ui/kit.jsx'
import Records, { Board, Grid } from '../ui/Table.jsx'

const col = (label, t = 'text') => ({ label, t })
export const Clients = () => <><PageHead title="Clients" /><Records entity="clients" /></>
export const Visits = () => <><PageHead title="Site visits" /><Records entity="visits" /></>
export const Materials = () => <><PageHead title="Materials" /><Records entity="materials" /></>

export function Projects() {
  const s = useStore(), [name, setName] = useState(''), [busy, run] = useBusy()
  const edit = s.can('projects', 'edit')
  const add = (e) => { e.preventDefault(); if (name.trim()) run(async () => { await s.save('project_types', null, { name }); setName(''); s.toast('Project type added') }) }
  const drop = async (t) => {
    const used = s.db.projects.filter((p) => p.type === t.id).length
    if (await s.ask({ title: `Delete the type ${t.name}?`, text: used ? `${used} ${used === 1 ? 'project uses' : 'projects use'} it and will show no type.` : 'No project uses it.', yes: 'Delete type', danger: true })) run(async () => { await s.remove('project_types', t); s.toast('Project type deleted') })
  }
  return <>
    <PageHead title="Projects" /><Records entity="projects" />
    <Panel title="Project types">
      <div className="types">{s.db.project_types.map((t) => <span key={t.id}>{t.name}{edit && <button type="button" className="icon" aria-label={`Delete type ${t.name}`} onClick={() => drop(t)}><LuTrash2 /></button>}</span>)}
        {edit && <form onSubmit={add}><input aria-label="New project type" placeholder="New project type" value={name} onChange={(e) => setName(e.target.value)} /><button disabled={busy || !name.trim()}><LuPlus aria-hidden />Add type</button></form>}</div>
    </Panel>
  </>
}

export function Tasks({ route }) {
  const s = useStore(), { db } = s, [, run] = useBusy(), edit = s.can('tasks', 'edit')
  const move = (t, status) => run(async () => { await s.save('tasks', t.id, { status }); s.toast(`Moved to ${status}`) })
  const row = (id, name, list) => { const x = C.taskStats(list); return { id, cells: [name, x.assigned, x.completed, x.pending, x.overdue] } }
  const cols = [col('Name'), col('Assigned', 'num'), col('Completed', 'num'), col('Pending', 'num'), col('Overdue', 'num')]
  const card = (t) => {
    const waits = t.depends_on && db.tasks.find((x) => x.id === t.depends_on && C.isOpen(x))
    return <>
      <button type="button" className="rowname" onClick={() => s.setForm({ entity: 'tasks', row: t })}>{t.title}</button>
      {t.project && <p>{s.nameOf('projects', t.project)}</p>}
      <p className="cardmeta"><Status v={t.priority} />{t.milestone && <span className="status idle">Milestone</span>}{t.due && <span className={C.isOverdue(t) ? 'late' : ''}>{C.isOverdue(t) ? 'Late, ' : ''}{F.date(t.due)}</span>}</p>
      {waits && <p className="hint">Waiting on {waits.title}</p>}
      {t.assignee && <p className="person"><i aria-hidden>{F.initials(s.nameOf('team', t.assignee))}</i>{s.nameOf('team', t.assignee)}</p>}
    </>
  }
  return <>
    <PageHead title="Tasks">{edit && route === 'tasks' && <button type="button" className="primary" onClick={() => s.setForm({ entity: 'tasks', n: Date.now() })}><LuPlus aria-hidden />Add task</button>}</PageHead>
    <Tabs value={route} items={[['tasks', 'Board'], ['tasks-list', 'List']]} />
    {route === 'tasks' ? <Board entity="tasks" columns={TASK_STATUS} card={card} onMove={move} edit={edit} /> : <>
      <Records entity="tasks" />
      <div className="two">
        <Panel title="By employee"><Grid cols={cols} rows={db.team.map((e) => row(e.id, e.name, db.tasks.filter((t) => C.worksOn(t, e.id)))).filter((r) => r.cells[1])} /></Panel>
        <Panel title="By project"><Grid cols={cols} rows={db.projects.map((p) => row(p.id, p.name, db.tasks.filter((t) => t.project === p.id))).filter((r) => r.cells[1])} /></Panel>
      </div></>}
  </>
}

export function Suppliers() {
  const s = useStore(), costs = C.costs(s.db)
  const rows = s.db.suppliers.map((x) => {
    const mine = costs.filter((c) => c.supplier === x.id), total = C.sum(mine, (c) => c.amount), paid = C.sum(mine.filter((c) => c.status === 'Paid'), (c) => c.amount)
    return { id: x.id, cells: [x.name, mine.length, total, paid, C.sum([total, -paid], (v) => v)] }
  }).filter((r) => r.cells[1])
  return <><PageHead title="Suppliers" /><Records entity="suppliers" /><Panel title="Purchases by supplier"><Grid cols={[col('Supplier'), col('Bills', 'num'), col('Total', 'money'), col('Paid', 'money'), col('Still to pay', 'money')]} rows={rows} empty="No purchases yet. Choose a supplier on a material to see it here." /></Panel></>
}

export function Stats({ items }) {
  return <ul className="stats">{items.map(([label, v, tone]) => <li key={label} className={tone}><span>{label}</span><b>{F.money(v)}</b></li>)}</ul>
}
export function Finance() {
  const { db } = useStore(), t = C.totals(db)
  return <><PageHead title="Finance" note="Purchases with a price in Materials are counted here automatically." />
    <Stats items={[['Income received', t.received], ['Material purchases', t.materials], ['Other expenses', t.other], ['Salaries and advances', t.salaries], [t.profit < 0 ? 'Net loss' : 'Net profit', t.profit, t.profit < 0 ? 'loss' : 'main'], ['Pending from clients', t.pending], ['Bills to pay', t.unpaid]]} />
    <Records entity="finance" /></>
}

export function Payroll({ route }) {
  const s = useStore(), { db } = s, [month, setMonth] = useState(today().slice(0, 7)), [busy, run] = useBusy()
  const generate = () => run(async () => {
    const rows = C.generatePayroll(db, month)
    if (!rows.length) return s.toast(db.salaries.length ? `Everyone already has a payroll record for ${F.month(month)}.` : 'Add salary records first.', true)
    for (const r of rows) await s.save('payroll', null, r)
    s.toast(`${rows.length} payroll ${rows.length === 1 ? 'record' : 'records'} made for ${F.month(month)}`)
  })
  const sums = (by) => C.payrollSummary(db, by).map((x) => ({ id: x.period, cells: [by === 'year' ? x.period : F.month(x.period), x.net, x.paid, x.pending, x.deductions, x.recovered] }))
  const cols = [col('Period'), col('Net salary', 'money'), col('Paid', 'money'), col('Pending', 'money'), col('Deductions', 'money'), col('Advance recovered', 'money')]
  const left = db.team.map((e) => ({ id: e.id, cells: [e.name, C.advanceLeft(db, e.id)] })).filter((r) => r.cells[1] > 0)
  return <>
    <PageHead title="Payroll">{route === 'payroll' && s.can('payroll', 'edit') && <><input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} /><button type="button" onClick={generate} disabled={busy || !month}>{busy ? 'Making…' : 'Make month from salary records'}</button></>}</PageHead>
    <Tabs value={route} items={[['payroll', 'Payroll'], ['payroll-salaries', 'Salary records'], ['payroll-advances', 'Salary advances']]} />
    {route === 'payroll-salaries' ? <Records key="s" entity="salaries" /> : route === 'payroll-advances' ? <Records key="a" entity="advances" /> : <>
      <Records key="p" entity="payroll" />
      <div className="two">
        <Panel title="Monthly summary"><Grid cols={cols} rows={sums('month')} /></Panel>
        <Panel title="Yearly summary"><Grid cols={cols} rows={sums('year')} /></Panel>
      </div>
      <Panel title="Advances still to recover"><Grid cols={[col('Employee'), col('Left', 'money')]} rows={left} empty="No advances to recover." /></Panel></>}
  </>
}

export function Team() {
  const s = useStore(), { db } = s
  return <><PageHead title="Team" /><Records entity="team" />
    <Panel title="Performance"><Grid cols={[col('Name'), col('Completed', 'num'), col('Active', 'num'), col('Overdue', 'num')]} rows={db.team.map((e) => { const x = C.taskStats(db.tasks.filter((t) => C.worksOn(t, e.id))); return { id: e.id, cells: [e.name, x.completed, x.pending, x.overdue] } })} /></Panel>
    {s.me.admin && <Panel title="Access" note="New employees see nothing until you choose. Picking a role fills in its usual access, which you can then adjust. Changes save immediately."><div className="access">{db.team.map((e) => <Access key={e.id} e={e} />)}</div></Panel>}
  </>
}
function Access({ e }) {
  const s = useStore(), [busy, run] = useBusy(), [link, setLink] = useState('')
  const save = (patch) => run(async () => { await s.save('team', e.id, patch); s.toast(`Access saved for ${e.name}`) })
  const invite = () => run(async () => { const { token } = await adapter.inviteFor(e.id); setLink(`${location.origin}${location.pathname}#invite-${token}`) })
  const role = (r) => save(r === 'Admin' ? { role: r, admin: true } : { role: r || null, admin: false, access: ROLES[r] || {} })
  return (
    <details><summary><i aria-hidden>{F.initials(e.name)}</i><span><b>{e.name}</b><small>{!e.active ? 'Access off' : e.admin ? 'Admin, full access' : e.role || 'No access yet'}{s.mode === 'live' && (e.has_login ? '' : ', no login yet')}</small></span></summary>
      <fieldset disabled={busy}>
        <label>Role<select value={e.admin ? 'Admin' : e.role || ''} onChange={(x) => role(x.target.value)}><option value="">No role</option><option>Admin</option>{Object.keys(ROLES).map((r) => <option key={r}>{r}</option>)}</select></label>
        {!e.admin && SECTIONS.map(([k, label]) => <label key={k}>{label}<select value={e.access?.[k] || ''} onChange={(x) => save({ access: { ...e.access, [k]: x.target.value } })}><option value="">Hidden</option><option value="view">View</option>{k !== 'reports' && <option value="edit">View and edit</option>}</select></label>)}
        <label className="check"><input type="checkbox" checked={!!e.active} onChange={(x) => save({ active: x.target.checked })} />Can sign in</label>
      </fieldset>
      {s.mode === 'live' && e.active && <div className="invite"><button type="button" disabled={busy} onClick={invite}>{e.has_login ? 'Create password reset link' : 'Create login link'}</button>
        {link && <><input readOnly aria-label="Login link" value={link} onFocus={(x) => x.target.select()} /><button type="button" onClick={() => run(async () => { await navigator.clipboard.writeText(link); s.toast('Link copied') })}><LuCopy aria-hidden />Copy</button><p className="hint">Send this to {e.name} only. It works once, for 7 days.</p></>}</div>}
    </details>
  )
}
export const NoAccess = () => <><PageHead title="Waiting for access" /><div className="panel"><Empty>An admin needs to choose what you can open. Ask them to set your role under Team, then reload this page.</Empty></div></>

import { useEffect, useRef, useState } from 'react'
import { floorPlan, health, progress } from '../lib/calc.js'
import * as F from '../lib/format.js'
import { useStore } from '../store.jsx'

function useWidth() {
  const ref = useRef(null), [w, set] = useState(0)
  useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect() }, [])
  return [ref, w]
}
const nice = (m) => { if (m <= 0) return 1000; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= m) }

/** Two columns per month: money in and money out. */
export function MonthColumns({ data }) {
  const [ref, w] = useWidth(), [on, setOn] = useState(null)
  const h = 300, L = 52, B = 26, T = 10
  const top = nice(Math.max(...data.flatMap((d) => [d.received, d.out]), 0))
  const band = (w - L) / data.length, bw = Math.max(9, Math.min(22, (band - 14) / 2)), y = (v) => T + (h - T - B) * (1 - v / top)
  const bar = (x, v, c) => { const r = Math.min(4, h - B - y(v)); return v > 0 && <path className={c} d={`M${x} ${h - B}V${y(v) + r}q0 ${-r} 4 ${-r}h${bw - 8}q4 0 4 ${r}V${h - B}z`} /> }
  return (
    <div className="chart" ref={ref}>
      <p className="legend"><span className="k1">Received</span><span className="k2">Paid out, with salaries</span></p>
      {w > 0 && <svg width={w} height={h} role="img" aria-label={`Money in and out. ${data.map((d) => `${F.month(d.period)}: received ${F.money(d.received)}, paid out ${F.money(d.out)}`).join('; ')}`}>
        {[0, 0.5, 1].map((t) => <g key={t}><line x1={L} x2={w} y1={y(top * t)} y2={y(top * t)} className="gridline" /><text x={L - 8} y={y(top * t) + 4} textAnchor="end">{F.short(top * t)}</text></g>)}
        {data.map((d, i) => {
          const x = L + band * i, c = x + band / 2
          return <g key={d.period} className={on !== null && on !== i ? 'dim' : ''}>{bar(c - bw - 1, d.received, 'c1')}{bar(c + 1, d.out, 'c2')}<text x={c} y={h - 7} textAnchor="middle">{F.monthShort(d.period)}</text>
            <rect x={x} y={0} width={band} height={h} fill="transparent" onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onClick={() => setOn(i)} /></g>
        })}
      </svg>}
      {on !== null && <div className="tip" style={{ left: Math.min(w - 190, Math.max(0, L + band * on + band / 2 - 95)) }}><b>{F.month(data[on].period)}</b><span>Received<b>{F.money(data[on].received)}</b></span><span>Projects<b>{F.money(data[on].spent)}</b></span><span>Salaries<b>{F.money(data[on].salaries)}</b></span><span>Net<b>{F.money(data[on].profit)}</b></span></div>}
    </div>
  )
}

export function Bars({ data, format = F.num, tone = 'c1', empty = 'Nothing in this period.' }) {
  const top = Math.max(...data.map((d) => d[1]), 0)
  if (!top) return <p className="hint pad">{empty}</p>
  return <ul className="hbars">{data.map(([label, v], i) => <li key={i}><span>{label}</span><i><b className={tone} style={{ width: `${(v / top) * 100}%` }} /></i><em>{format(v)}</em></li>)}</ul>
}

/** Spending against budget. The upright line is the budget. */
export function Budgets({ data }) {
  if (!data.length) return <p className="hint pad">Add an estimated budget to a project to see it here.</p>
  return <ul className="budgets">{data.map((d) => {
    const top = Math.max(d.budget, d.total), over = d.total > d.budget
    return <li key={d.id}><div><span>{d.name}</span><em>{F.short(d.total)} of {F.short(d.budget)}{over && <strong>Over by {F.short(d.total - d.budget)}</strong>}</em></div>
      <i><b className={over ? 'over' : 'c1'} style={{ width: `${(d.total / top) * 100}%` }} /><u style={{ left: `calc(${(d.budget / top) * 100}% - 2px)` }} /></i></li>
  })}</ul>
}

const WORD = { fine: 'on track', soon: 'due this week', late: 'something is late' }
/** Active projects as rooms: the bigger the job, the bigger the room. Colour rises with progress. */
export function FloorPlan({ projects, onOpen }) {
  const { db, nameOf } = useStore(), [ref, w] = useWidth()
  const small = w < 520, h = small ? 460 : 384, max = small ? 6 : 9
  const items = projects.map((p) => ({ p, value: Number(p.quoted) || Number(p.budget) || 0 })).sort((a, b) => b.value - a.value)
  const biggest = Math.max(...items.map((i) => i.value), 1)
  const shown = items.slice(0, max).map((i) => ({ ...i, weight: Math.sqrt(Math.max(i.value / biggest, 0.09)) }))
  return (
    <>
      <div className="plan" ref={ref} style={{ height: h }}>
        {w > 0 && floorPlan(shown, w - 6, h - 6).map(({ p, x, y, w: rw, h: rh }) => {
          const done = progress(db, p), state = health(db, p)
          return (
            <button key={p.id} type="button" className={`room ${state}`} style={{ left: x + 3, top: y + 3, width: rw, height: rh }} onClick={() => onOpen(p)} aria-label={`${p.name}, ${p.status}, ${done}% done, ${WORD[state]}`}>
              <span className="fill" style={{ height: `${done}%` }} />
              <span className="room-text"><b>{p.name}</b>{rh > 92 && <span>{p.status}</span>}{rh > 130 && rw > 150 && <span>{p.due ? `Due ${F.date(p.due)}` : nameOf('clients', p.client)}</span>}</span>
              <span className="room-pct">{done}%</span>
              {rw > 130 && rh > 80 && <svg className="door" width="34" height="34" viewBox="0 0 34 34" aria-hidden><path d="M4 34V6A28 28 0 0 1 32 34" /></svg>}
            </button>)
        })}
      </div>
      <p className="planlegend"><span className="fine">On track</span><span className="soon">Due this week</span><span className="late">Something is late</span><span className="gap" />{items.length > max ? `${items.length - max} more in Projects` : 'Bigger room, bigger job. Colour rises with progress.'}</p>
    </>
  )
}

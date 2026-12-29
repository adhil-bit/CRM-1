import { useMemo, useState } from 'react'
import { LuCopy, LuFileSpreadsheet, LuPlus, LuSearch, LuArrowUp, LuArrowDown, LuMapPin } from 'react-icons/lu'
import { ENTITIES, TONE } from '../lib/schema.js'
import { toCSV, toXLSX, saveFile } from '../lib/export.js'
import { fieldOf, isNumber, show, useStore, valueOf } from '../store.jsx'
import { Bar, Empty, Status, useBusy } from './kit.jsx'

export function Grid({ cols, rows, foot, onRow, empty = 'Nothing here yet.' }) {
  const [sort, setSort] = useState(null)
  const [limit, setLimit] = useState(100)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const { i, dir } = sort
    return [...rows].sort((a, b) => {
      const x = a.cells[i], y = b.cells[i], ex = x === '' || x == null, ey = y === '' || y == null
      if (ex || ey) return ex - ey
      return dir * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }))
    })
  }, [rows, sort])
  if (!rows.length) return <Empty>{empty}</Empty>
  const cls = (i, v) => isNumber(cols[i].t) ? `n${v < 0 ? ' neg' : ''}` : undefined
  return (
    <>
      <div className="tablewrap"><table>
        <thead><tr>{cols.map((c, i) => (
          <th key={i} className={cls(i)} aria-sort={sort?.i === i ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
            <button type="button" onClick={() => setSort((s) => s?.i === i ? (s.dir > 0 ? { i, dir: -1 } : null) : { i, dir: 1 })}>{c.label}{sort?.i === i && (sort.dir > 0 ? <LuArrowUp aria-hidden /> : <LuArrowDown aria-hidden />)}</button>
          </th>))}</tr></thead>
        <tbody>{sorted.slice(0, limit).map((r) => (
          <tr key={r.id} className={onRow && 'link'} onClick={onRow && (() => onRow(r))}>
            {r.cells.map((v, i) => <td key={i} data-l={cols[i].label} className={cls(i, v)}>
              {i === 0 && onRow ? <button type="button" className="rowname" onClick={(e) => { e.stopPropagation(); onRow(r) }}>{show(cols[i].t, v) || 'Untitled'}</button>
                : cols[i].t === 'status' ? <Status v={v} />
                : cols[i].t === 'place' ? v && <a className="maplink" href={v} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}><LuMapPin aria-hidden />Open map</a>
                : cols[i].t === 'pct' ? <span className="pct"><Bar v={v} />{v}%</span>
                : show(cols[i].t, v)}</td>)}
          </tr>))}</tbody>
        {foot && <tfoot><tr>{foot.map((v, i) => <td key={i} data-l={cols[i].label} className={cls(i, v)}>{show(cols[i].t, v)}</td>)}</tr></tfoot>}
      </table></div>
      {sorted.length > limit && <button type="button" className="more" onClick={() => setLimit((l) => l + 200)}>Show more ({sorted.length - limit} left)</button>}
    </>
  )
}

export function ExportButtons({ name, cols, rows }) {
  const s = useStore(), [busy, run] = useBusy()
  const head = cols.map((c) => c.label)
  return <>
    <button type="button" onClick={() => run(async () => { await navigator.clipboard.writeText(toCSV(head, rows)); s.toast('Copied as CSV') })}><LuCopy aria-hidden />Copy as CSV</button>
    <button type="button" disabled={busy} onClick={() => run(async () => { await saveFile(toXLSX(name, head, rows), `${name}.xlsx`); s.toast('Excel file saved') })}><LuFileSpreadsheet aria-hidden />Export Excel</button>
  </>
}

/** Search, filter, export and table for one record type. */
export default function Records({ entity }) {
  const s = useStore(), e = ENTITIES[entity]
  const [q, setQ] = useState(''), [status, setStatus] = useState('')
  const statusField = e.status && e.fields.find((x) => x.k === e.status)
  const cols = e.cols.map((k) => { const x = fieldOf(entity, k); return { ...x, t: k === e.status ? 'status' : x.t } })
  const match = (r) => { const text = e.fields.filter((x) => x.t !== 'place').map((x) => valueOf(s, entity, r, x.k)).join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).every((w) => text.includes(w)) }
  const list = s.db[entity].filter((r) => (!status || r[e.status] === status) && (!q || match(r)))
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''))
  const rows = list.map((r) => ({ id: r.id, row: r, cells: e.cols.map((k) => valueOf(s, entity, r, k)) }))
  // Exports carry every field, not just the visible columns.
  const every = [...e.fields.map((x) => x.k), ...Object.keys(e.computed || {})].map((k) => fieldOf(entity, k))
  const edit = entity === 'team' ? s.me.admin : s.can(e.section, 'edit')
  const label = e.many.toLowerCase()
  return (
    <section className="records">
      <div className="toolbar">
        <label className="search"><LuSearch aria-hidden /><input type="search" placeholder={`Search ${label}`} aria-label={`Search ${label}`} value={q} onChange={(x) => setQ(x.target.value)} /></label>
        {statusField && <select aria-label="Status" value={status} onChange={(x) => setStatus(x.target.value)}><option value="">All statuses</option>{statusField.opts.map((o) => <option key={o}>{o}</option>)}</select>}
        <span className="gap" />
        <ExportButtons name={e.many} cols={every} rows={list.map((r) => every.map((x) => valueOf(s, entity, r, x.k)))} />
        {edit && <button type="button" className="primary" onClick={() => s.setForm({ entity, n: Date.now() })}><LuPlus aria-hidden />Add {e.one}</button>}
      </div>
      <div className="panel flush"><Grid cols={cols} rows={rows} onRow={(r) => s.setForm({ entity, row: r.row })} empty={q || status ? 'Nothing matches. Clear the search or filter to see everything.' : `Nothing added yet.${edit ? ` Use “Add ${e.one}” to start.` : ''}`} /></div>
    </section>
  )
}

export function Board({ entity, columns, card, onMove, edit }) {
  const s = useStore(), [over, setOver] = useState(null), [drag, setDrag] = useState(null)
  return (
    <div className="board">{columns.map((c) => {
      const list = s.db[entity].filter((r) => r.status === c)
      return (
        <section key={c} className={`lane ${TONE[c] || 'busy'} ${over === c ? 'over' : ''}`} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(c) } }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null) }}
          onDrop={(e) => { e.preventDefault(); setOver(null); if (drag && drag.status !== c) onMove(drag, c); setDrag(null) }}>
          <h2>{c}<span>{list.length}</span></h2>
          {list.map((r) => (
            <article key={r.id} draggable={edit} onDragStart={(e) => { e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; setDrag(r) }} onDragEnd={() => { setDrag(null); setOver(null) }} className={drag?.id === r.id ? 'dragging' : ''}>
              {card(r)}
              {edit && <label className="move">Move to<select value={c} onChange={(e) => onMove(r, e.target.value)}>{columns.map((o) => <option key={o}>{o}</option>)}</select></label>}
            </article>))}
        </section>)
    })}</div>
  )
}

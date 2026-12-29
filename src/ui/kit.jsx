import { useEffect, useRef, useState } from 'react'
import { LuX, LuTriangleAlert, LuCheck, LuCircle, LuCircleDot, LuBan } from 'react-icons/lu'
import { TONE } from '../lib/schema.js'
import { useStore } from '../store.jsx'

export function Status({ v }) {
  if (!v) return null
  const tone = TONE[v] || 'busy'
  const I = { good: LuCheck, bad: LuBan, warn: LuTriangleAlert, idle: LuCircle, busy: LuCircleDot }[tone]
  return <span className={`status ${tone}`}><I aria-hidden />{v}</span>
}
export const Empty = ({ children }) => <div className="empty"><p>{children}</p></div>
export const Bar = ({ v }) => <span className="bar" aria-hidden><i style={{ width: `${Math.min(100, Math.max(0, v))}%` }} /></span>

export function Panel({ title, note, action, className = '', children }) {
  return <section className={`panel ${className}`}><header><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{action}</header>{children}</section>
}
export function PageHead({ title, note, children }) {
  return <div className="pagehead"><div><h1>{title}</h1>{note && <p>{note}</p>}</div>{children && <div className="actions">{children}</div>}</div>
}
export function Tabs({ items, value }) {
  return <nav className="tabs" aria-label="Views">{items.map(([k, label]) => <a key={k} href={`#${k}`} aria-current={k === value ? 'page' : undefined}>{label}</a>)}</nav>
}

export function Dialog({ className = '', label, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className={className} aria-label={label} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose() } }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="dialog-in">{children}</div>
    </dialog>
  )
}
export const CloseButton = ({ onClick }) => <button type="button" className="icon" aria-label="Close" onClick={onClick}><LuX /></button>

export function Question() {
  const { question: q } = useStore()
  if (!q) return null
  return (
    <Dialog className="ask" label={q.title} onClose={() => q.done(false)}>
      <h2>{q.title}</h2><p>{q.text}</p>
      <div className="actions"><button type="button" onClick={() => q.done(false)}>{q.no || 'Cancel'}</button><button type="button" className={q.danger ? 'danger' : 'primary'} onClick={() => q.done(true)}>{q.yes}</button></div>
    </Dialog>
  )
}

/** Runs one async action at a time, so a double click cannot save twice. Errors show as a message. */
export function useBusy() {
  const { toast } = useStore()
  const [busy, set] = useState(false)
  const lock = useRef(false)
  const run = async (fn) => {
    if (lock.current) return
    lock.current = true; set(true)
    try { return await fn() } catch (e) { toast(e.message || 'Something went wrong. Try again.', true) } finally { lock.current = false; set(false) }
  }
  return [busy, run]
}

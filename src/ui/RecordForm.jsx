import { useId, useRef, useState } from 'react'
import { LuPaperclip, LuTrash2, LuDownload } from 'react-icons/lu'
import { ENTITIES, blank, validate } from '../lib/schema.js'
import { MAX_FILE } from '../lib/rules.js'
import { advanceLeft } from '../lib/calc.js'
import * as F from '../lib/format.js'
import { adapter, useStore } from '../store.jsx'
import PlaceField from './PlaceField.jsx'
import { CloseButton, Dialog, useBusy } from './kit.jsx'

export default function RecordForm() {
  const { form } = useStore()
  return form ? <Sheet key={`${form.entity}-${form.row?.id || form.n}`} {...form} /> : null
}
const cap = (t) => t[0].toUpperCase() + t.slice(1)

function Sheet({ entity, row, preset }) {
  const s = useStore(), e = ENTITIES[entity]
  const [v, setV] = useState(() => row ? { ...row } : blank(entity, preset))
  const [errors, setErrors] = useState({})
  const [dirty, setDirty] = useState(false)
  const [busy, run] = useBusy()
  const body = useRef(null)
  const edit = entity === 'team' ? !!s.me.admin : s.can(e.section, 'edit')
  const set = (k, x) => { setDirty(true); setV((o) => ({ ...o, [k]: x })); setErrors((o) => ({ ...o, [k]: undefined })) }
  const name = row && (e.fields.find((x) => x.k === e.title)?.t === 'ref' ? s.nameOf('team', row[e.title]) : row[e.title])

  const close = async () => {
    if (busy) return
    if (!dirty || await s.ask({ title: 'Discard your changes?', text: 'What you typed here has not been saved.', yes: 'Discard', no: 'Keep editing', danger: true })) s.setForm(null)
  }
  const submit = (ev) => {
    ev.preventDefault()
    const bad = validate(entity, v)
    setErrors(bad)
    const first = Object.keys(bad)[0]
    if (first) { body.current.querySelector(`[data-k="${first}"]`)?.focus(); return }
    run(async () => {
      await s.save(entity, row?.id, Object.fromEntries(e.fields.map((x) => [x.k, v[x.k] ?? null])))
      s.toast(row ? 'Changes saved' : `${cap(e.one)} added`)
      s.setForm(null)
    })
  }
  const remove = async () => {
    if (!await s.ask({ title: `Delete ${name || `this ${e.one}`}?`, text: `${e.files ? 'Its files are deleted too. ' : ''}This cannot be undone.`, yes: `Delete ${e.one}`, danger: true })) return
    run(async () => { await s.remove(entity, row); s.toast(`${cap(e.one)} deleted`); s.setForm(null) })
  }
  const owed = entity === 'payroll' && v.employee ? advanceLeft(s.db, v.employee) : 0

  return (
    <Dialog className="sheet" label={row ? `Edit ${e.one}` : `Add ${e.one}`} onClose={close}>
      <form onSubmit={submit} noValidate>
        <header><h2>{name || `Add ${e.one}`}</h2><CloseButton onClick={close} /></header>
        <div className="sheet-body" ref={body}>
          <div className="grid">
            {e.fields.filter((x) => !x.when || x.when(v)).map((x) => <Field key={x.k} x={x} v={v[x.k]} set={(y) => set(x.k, y)} error={errors[x.k]} self={row?.id} off={!edit || busy} all={v} title={name || v[e.title]} fill={(k, y) => setV((o) => (o[k] ? o : { ...o, [k]: y }))} />)}
          </div>
          {owed > 0 && <p className="hint">Advance still to recover: {F.money(owed)}</p>}
          {e.files && (row ? <Files entity={entity} id={row.id} edit={edit} /> : <p className="hint">You can attach files after saving.</p>)}
        </div>
        <footer>
          {row && edit && <button type="button" className="danger quiet" onClick={remove} disabled={busy}><LuTrash2 aria-hidden />Delete</button>}
          <span className="gap" />
          <button type="button" onClick={close}>{edit ? 'Cancel' : 'Close'}</button>
          {edit && <button className="primary" disabled={busy}>{busy ? 'Saving…' : row ? 'Save changes' : `Add ${e.one}`}</button>}
        </footer>
      </form>
    </Dialog>
  )
}

function Field({ x, v, set, error, self, off, all, title, fill }) {
  const s = useStore(), id = useId()
  const p = { id, disabled: off, 'data-k': x.k, 'aria-invalid': !!error || undefined, 'aria-describedby': error || x.hint ? `${id}-h` : undefined }
  const on = (e) => set(e.target.value)
  let control
  if (x.t === 'place') return <PlaceField label={x.label} v={v} set={set} off={off} title={title} address={all[x.fills]} fillAddress={(a) => fill(x.fills, a)} />
  if (x.t === 'long') control = <textarea {...p} rows={3} value={v ?? ''} onChange={on} />
  else if (x.t === 'select') control = <select {...p} value={v ?? ''} onChange={on}>{(x.blank || !v) && <option value="">Not set</option>}{x.opts.map((o) => <option key={o}>{o}</option>)}</select>
  else if (x.t === 'ref') {
    const list = s.db[x.ref].filter((r) => r.id !== self && (x.ref !== 'team' || r.active || r.id === v))
    control = <select {...p} value={v ?? ''} onChange={on}><option value="">{x.req ? 'Choose' : 'None'}</option>{list.map((r) => <option key={r.id} value={r.id}>{(r.name || r.title) + (r.code ? ` (${r.code})` : '')}</option>)}</select>
  } else if (x.t === 'refs') {
    const list = v || [], people = s.db[x.ref].filter((r) => r.active || list.includes(r.id))
    return <div className="field wide" role="group" aria-label={x.label}><span className="label">{x.label}</span><div className="chips">{people.map((r) => <label key={r.id}><input type="checkbox" disabled={off} checked={list.includes(r.id)} onChange={(e) => set(e.target.checked ? [...list, r.id] : list.filter((i) => i !== r.id))} />{r.name}</label>)}</div></div>
  } else if (x.t === 'bool') return <div className="field"><span className="label">{x.label}</span><label className="check"><input type="checkbox" disabled={off} checked={!!v} onChange={(e) => set(e.target.checked)} />Yes</label></div>
  else {
    const type = { money: 'number', num: 'number', tel: 'tel', email: 'email', date: 'date', time: 'time', month: 'month' }[x.t] || 'text'
    control = <input {...p} type={type} value={v ?? ''} onChange={on} onWheel={(e) => type === 'number' && e.currentTarget.blur()} {...(type === 'number' ? { min: x.min ?? 0, max: x.max, step: 'any', inputMode: 'decimal' } : {})} list={x.list && `${id}-l`} />
  }
  return (
    <div className={`field ${x.wide || x.t === 'long' ? 'wide' : ''}`}>
      <label htmlFor={id}>{x.label}{x.t === 'money' && ' (₹)'}{x.req && <span className="req"> required</span>}</label>
      {control}
      {x.list && <datalist id={`${id}-l`}>{x.list.map((o) => <option key={o} value={o} />)}</datalist>}
      {(error || x.hint) && <p id={`${id}-h`} className={error ? 'error' : 'hint'}>{error || x.hint}</p>}
    </div>
  )
}

function Files({ entity, id, edit }) {
  const s = useStore(), [busy, run] = useBusy()
  const list = s.db.files.filter((f) => f.tbl === entity && f.record_id === id)
  const add = (ev) => {
    const picked = [...ev.target.files]; ev.target.value = ''
    run(async () => {
      for (const f of picked) {
        if (f.size > MAX_FILE) { s.toast(`${f.name} is over 4 MB, so it was not uploaded.`, true); continue }
        await s.addFile(entity, id, f)
      }
    })
  }
  const open = (f) => run(async () => { Object.assign(document.createElement('a'), { href: await adapter.fileUrl(f), download: f.name }).click() })
  const drop = async (f) => { if (await s.ask({ title: `Delete ${f.name}?`, text: 'This cannot be undone.', yes: 'Delete file', danger: true })) run(() => s.dropFile(f)) }
  return (
    <section className="files"><h3>Files</h3>
      {list.length === 0 && <p className="hint">No files yet.</p>}
      <ul>{list.map((f) => <li key={f.id}><LuPaperclip aria-hidden /><span>{f.name}<small>{F.size(f.size)}</small></span><button type="button" className="icon" aria-label={`Download ${f.name}`} onClick={() => open(f)}><LuDownload /></button>{edit && <button type="button" className="icon" aria-label={`Delete ${f.name}`} onClick={() => drop(f)}><LuTrash2 /></button>}</li>)}</ul>
      {edit && <label className="upload"><input type="file" multiple onChange={add} disabled={busy} /><LuPaperclip aria-hidden />{busy ? 'Uploading…' : 'Add files, up to 4 MB each'}</label>}
    </section>
  )
}

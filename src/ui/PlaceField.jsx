import { useEffect, useId, useRef, useState } from 'react'
import { LuCopy, LuExternalLink, LuLocateFixed, LuMapPin, LuMapPinned, LuSearch, LuShare2, LuTrash2 } from 'react-icons/lu'
import { addressAt, findPlaces, isShortLink, readPin, readPlace, shareUrl, toPin } from '../lib/places.js'
import { useStore } from '../store.jsx'
import { useBusy } from './kit.jsx'

const KERALA = { lat: 10.35, lng: 76.3, zoom: 7 }

/** Map location: search, tap the map, paste a link or use the phone's position. Gives a link anyone can open. */
export default function PlaceField({ label, v, set, address, fillAddress, off, title }) {
  const s = useStore(), id = useId(), [busy, run] = useBusy()
  const pin = readPin(v), url = shareUrl(v)
  const [open, setOpen] = useState(!!pin), [q, setQ] = useState(''), [found, setFound] = useState(null), [view, setView] = useState(null), [note, setNote] = useState('')

  const place = (p, name) => {
    set(toPin(p)); setFound(null); setNote('')
    if (name) fillAddress(name)
    else if (!address) addressAt(p).then((a) => a && fillAddress(a), () => {}) // only a convenience
  }
  const look = (text) => run(async () => {
    const t = text.trim()
    if (!t) return
    setNote('')
    const direct = readPlace(t)
    if (direct) { place(direct); setView({ ...direct, zoom: 17 }); setQ(''); return }
    if (isShortLink(t)) { setNote('Short Google links hide the location. Open the link, then copy the full address from the browser and paste that.'); return }
    const list = await findPlaces(t)
    setFound(list)
    if (list[0]) setView({ ...list[0], zoom: 14 }); else setNote('No place found. Try the area or town name, then tap the exact spot on the map.')
  })
  const start = () => { setOpen(true); if (address) { setQ(address); look(address) } }
  const here = () => run(async () => {
    setOpen(true)
    if (!navigator.geolocation) throw new Error('This browser cannot give its location. Search instead.')
    const g = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, (e) => no(new Error(e.code === 1 ? 'Location is blocked for this site. Allow it from the address bar, or search instead.' : 'Could not get your location. Search instead.')), { enableHighAccuracy: true, timeout: 15000 }))
    const p = { lat: g.coords.latitude, lng: g.coords.longitude }
    place(p); setView({ ...p, zoom: 17 })
    if (g.coords.accuracy > 100) setNote(`This is accurate to about ${Math.round(g.coords.accuracy)} m. Drag the pin to the exact spot.`)
  })
  const copy = () => run(async () => { await navigator.clipboard.writeText(url); s.toast('Map link copied') })
  const share = () => navigator.share({ title, text: [title, address].filter(Boolean).join(', '), url }).catch(() => {})

  return (
    <div className="field wide place" role="group" aria-label={label}>
      <span className="label">{label}</span>
      {!open && (off ? <p className="hint">No map location added.</p> : <div className="actions">
        <button type="button" onClick={start} disabled={busy}><LuMapPinned aria-hidden />Add location on map</button>
        <button type="button" onClick={here} disabled={busy}><LuLocateFixed aria-hidden />Use my current location</button>
      </div>)}
      {open && <>
        {!off && <div className="actions">
          <label className="search"><LuSearch aria-hidden /><input id={id} type="search" aria-label="Search for a place, or paste a map link" placeholder="Search a place or paste a map link" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); look(q) } }} /></label>
          <button type="button" onClick={() => look(q)} disabled={busy || !q.trim()}>{busy ? 'Searching…' : 'Search'}</button>
          <button type="button" className="icon framed" aria-label="Use my current location" title="Use my current location" onClick={here} disabled={busy}><LuLocateFixed /></button>
        </div>}
        {note && <p className="hint" role="status">{note}</p>}
        {found?.length > 0 && <ul className="found">{found.map((p) => <li key={p.id}><button type="button" onClick={() => { place(p, p.short); setView({ ...p, zoom: 17 }) }}><LuMapPin aria-hidden /><span>{p.name}</span></button></li>)}</ul>}
        <Map pin={pin} view={view} onPick={off ? null : place} />
        {pin ? <>
          <div className="actions sharelink">
            <input readOnly aria-label="Map link to share" value={url} onFocus={(e) => e.target.select()} />
            <button type="button" className="primary" onClick={copy}><LuCopy aria-hidden />Copy link</button>
          </div>
          <div className="actions">
            <a href={url} target="_blank" rel="noopener noreferrer"><LuExternalLink aria-hidden />Open in Google Maps</a>
            {typeof navigator.share === 'function' && <button type="button" onClick={share}><LuShare2 aria-hidden />Share</button>}
            {!off && <button type="button" className="danger quiet" onClick={() => { set(''); setNote('') }}><LuTrash2 aria-hidden />Remove pin</button>}
          </div>
          {!off && <p className="hint">Drag the pin or tap the map to move it. Save to keep it.</p>}
        </> : !off && <p className="hint">Tap the exact spot on the map to drop a pin. You then get a link to share.</p>}
      </>}
    </div>
  )
}

function Map({ pin, view, onPick }) {
  const box = useRef(null), map = useRef(null), marker = useRef(null), pick = useRef(onPick), [ready, setReady] = useState(null), [bad, setBad] = useState(false)
  pick.current = onPick
  useEffect(() => {
    let gone = false, watch
    import('leaflet').then((mod) => {
      if (gone) return
      const L = mod.map ? mod : mod.default // depends on how the bundler wraps the library
      const c = pin ? { ...pin, zoom: 16 } : KERALA
      const m = map.current = L.map(box.current, { scrollWheelZoom: false }).setView([c.lat, c.lng], c.zoom)
      m.attributionControl.setPrefix(false)
      let good = 0
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' })
        .on('tileload', () => { good++; setBad(false) }).on('tileerror', () => { if (!good) setBad(true) }).addTo(m)
      m.on('click', (e) => { m.scrollWheelZoom.enable(); pick.current?.(e.latlng.wrap()) })
      watch = new ResizeObserver(() => m.invalidateSize()); watch.observe(box.current)
      setReady(() => L)
    }, () => setBad(true))
    return () => { gone = true; watch?.disconnect(); map.current?.remove(); map.current = null }
  }, [])
  const key = pin ? toPin(pin) : ''
  useEffect(() => {
    const L = ready, m = map.current
    if (!L || !m) return
    if (!pin) { marker.current?.remove(); marker.current = null; return }
    if (!marker.current) {
      const icon = L.divIcon({ className: 'pin', iconSize: [34, 44], iconAnchor: [17, 42], html: '<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true"><path d="M17 42C9 31 3 24 3 16a14 14 0 0 1 28 0c0 8-6 15-14 26z"/><circle cx="17" cy="16" r="5"/></svg>' })
      marker.current = L.marker([pin.lat, pin.lng], { icon, draggable: !!pick.current, alt: 'Site location', keyboard: false }).addTo(m)
      marker.current.on('dragend', (e) => pick.current?.(e.target.getLatLng().wrap()))
    } else marker.current.setLatLng([pin.lat, pin.lng])
    if (!m.getBounds().contains([pin.lat, pin.lng])) m.setView([pin.lat, pin.lng], Math.max(m.getZoom(), 15))
  }, [ready, key])
  useEffect(() => { if (ready && view) map.current?.setView([view.lat, view.lng], view.zoom) }, [ready, view])
  return <div className="mapwrap"><div ref={box} className="map" />{bad && <p className="mapbad">The map could not load. You can still paste coordinates or a Google Maps link above.</p>}</div>
}

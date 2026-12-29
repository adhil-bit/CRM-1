// Map locations without any API key: OpenStreetMap for the map and search, plain Google Maps links for sharing.
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const COUNTRY = 'in' // search results are limited to India; empty this to search everywhere

export const toPin = ({ lat, lng }) => `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`
export function readPin(v) {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(v || '')
  return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? { lat: Number(m[1]), lng: Number(m[2]) } : null
}
/** Opens in the Google Maps app on phones and in the browser elsewhere. */
export const shareUrl = (v) => { const p = readPin(v); return p ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : '' }

const N = '(-?\\d{1,3}\\.\\d+)'
const PATTERNS = [
  new RegExp(`!3d${N}!4d${N}`), // a place opened in Google Maps
  new RegExp(`mlat=${N}&mlon=${N}`), // an OpenStreetMap marker link
  new RegExp(`(?:[?&](?:q|query|ll|destination|daddr)=|geo:|loc:)\\s*${N},\\s*${N}`),
  new RegExp(`@${N},${N}`),
  new RegExp(`#map=[\\d.]+/${N}/${N}`),
  new RegExp(`^\\s*${N}\\s*[, ]\\s*${N}\\s*$`), // plain coordinates
]
/** Reads coordinates out of a pasted map link or "lat, lng" text. */
export function readPlace(text) {
  let t = String(text || '')
  try { t = decodeURIComponent(t) } catch { /* not encoded */ }
  for (const p of PATTERNS) { const m = p.exec(t); const pin = m && readPin(`${m[1]},${m[2]}`); if (pin) return pin }
  return null
}
export const isShortLink = (t) => /(?:maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(t)

async function ask(path, params) {
  let r
  try { r = await fetch(`${NOMINATIM}${path}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params })}`) } catch { throw new Error('Could not reach the map search. Check your internet, or tap the map instead.') }
  if (!r.ok) throw new Error('The map search is busy. Try again in a minute, or tap the map instead.')
  return r.json()
}
const brief = (name) => String(name || '').split(', ').filter((x) => !/^\d{6}$/.test(x) && x !== 'India').slice(0, 4).join(', ')
export async function findPlaces(q) {
  const list = await ask('/search', { q, limit: '5', ...(COUNTRY ? { countrycodes: COUNTRY } : {}) })
  return list.map((x) => ({ id: String(x.place_id), lat: Number(x.lat), lng: Number(x.lon), name: String(x.display_name), short: brief(x.display_name) })).filter((x) => readPin(toPin(x)))
}
export async function addressAt({ lat, lng }) {
  return brief((await ask('/reverse', { lat, lon: lng, zoom: '17' })).display_name)
}

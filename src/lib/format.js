const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const num = (v) => inr.format(Number(v) || 0)
export const money = (v) => { const x = Number(v) || 0; return `${x < 0 ? '−' : ''}₹${inr.format(Math.abs(x))}` }
export function short(v) {
  const x = Math.abs(Number(v) || 0), s = v < 0 ? '−' : '', t = (d) => String(Math.round((x / d) * 10) / 10)
  return x >= 1e7 ? `${s}₹${t(1e7)} Cr` : x >= 1e5 ? `${s}₹${t(1e5)} L` : x >= 1e3 ? `${s}₹${t(1e3)}K` : `${s}₹${Math.round(x)}`
}
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const date = (d) => { if (!d) return ''; const [y, m, x] = d.slice(0, 10).split('-').map(Number); return `${x} ${M[m - 1]} ${y}` }
export const month = (d) => { if (!/^\d{4}-\d\d/.test(d || '')) return d || ''; return `${M[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` }
export const monthShort = (d) => M[Number(d.slice(5, 7)) - 1]
export const size = (b) => b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
export const initials = (s = '') => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('')

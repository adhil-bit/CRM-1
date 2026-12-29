import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from '../src/lib/calc.js'
import * as P from '../src/lib/places.js'
import { TABLES } from '../src/lib/schema.js'
import { toCSV } from '../src/lib/export.js'

const db = () => ({ ...Object.fromEntries(TABLES.map((t) => [t, []])),
  team: [{ id: 'e', name: 'A' }],
  projects: [{ id: 'p', name: 'P', quoted: 100000, budget: 50000, status: 'Planning' }],
  finance: [
    { id: 1, type: 'Payment received', status: 'Paid', amount: 40000, date: '2026-12-29', project: 'p' },
    { id: 2, type: 'Payment received', status: 'Paid', amount: 15000, date: '2026-12-29' },
    { id: 3, type: 'Payment received', status: 'Pending', amount: 999, date: '2026-12-29', project: 'p' },
    { id: 4, type: 'Payment milestone', status: 'Paid', amount: 999, date: '2026-12-29', project: 'p' },
  ],
  materials: [{ id: 1, name: 'M', qty: 20, unit_price: 1500, project: 'p', date: '2026-12-29', paid: 'Paid' }, { id: 2, name: 'PVC', qty: 9, unit_price: 9, date: '2026-12-29' }, { id: 3, name: 'no price', qty: 100, unit_price: null, project: 'p' }],
  salaries: [{ id: 1, employee: 'e', basic: 20000, allowances: 2000 }],
  advances: [{ id: 1, employee: 'e', date: '2026-12-29', amount: 5000 }],
})
test('totals match the figures shown in the original app', () => {
  const d = db()
  const [row] = C.generatePayroll(d, '2026-12')
  assert.equal(row.recovered, 5000)
  d.payroll.push({ ...row, id: 1, paid: 17000, date: '2026-12-29' })
  assert.deepEqual(C.payrollRow(d, d.payroll[0]), { gross: 22000, net: 17000, paid: 17000, pending: 0, state: 'Paid' })
  const t = C.totals(d)
  assert.deepEqual([t.received, t.materials, t.salaries, t.profit, t.pending], [55000, 30081, 22000, 2919, 60000])
  assert.equal(C.advanceLeft(d, 'e'), 0)
  assert.equal(C.generatePayroll(d, '2026-12').length, 0)
  assert.equal(C.generatePayroll(d, '2027-01')[0].recovered, 0)
  const m = C.projectMoney(d, d.projects[0])
  assert.deepEqual([m.received, m.total, m.profit, m.over], [40000, 30000, 10000, false])
})
test('ranges', () => {
  const now = new Date(2027, 0, 3) // a Sunday
  assert.deepEqual(C.rangeOf('week', {}, now), { from: '2026-12-28', to: '2027-01-03' })
  assert.deepEqual(C.rangeOf('prev', {}, now), { from: '2026-12-01', to: '2026-12-31' })
  assert.deepEqual(C.rangeOf('m3', {}, now), { from: '2026-11-01', to: '2027-01-31' })
  assert.deepEqual(C.rangeOf('lyear', {}, now), { from: '2026-01-01', to: '2026-12-31' })
  assert.equal(C.inRange('', { from: '2026-01-01', to: '' }), false)
})
test('floor plan fills the space without overlap', () => {
  const r = C.floorPlan([5, 3, 2, 1, 1].map((weight, id) => ({ id, weight })), 600, 400)
  assert.ok(Math.abs(r.reduce((a, x) => a + x.w * x.h, 0) - 240000) < 1)
  for (const a of r) for (const b of r) if (a !== b) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01)
})
test('CSV text cannot run as a formula', () => assert.equal(toCSV(['a'], [['=1+1'], [-5], ['x,"y"']]), 'a\r\n\'=1+1\r\n-5\r\n"x,""y"""'))

test('map links and coordinates are read, and shared as a Google Maps link', () => {
  const ok = [['10.0159, 76.3419', 10.0159, 76.3419], ['https://www.google.com/maps/place/X/@9.9,76.2,17z/data=!3m1!8m2!3d9.931233!4d76.267303', 9.931233, 76.267303], ['https://www.google.com/maps/@11.2588,75.7804,15z', 11.2588, 75.7804],
    ['https://maps.google.com/?q=11.25%2C75.78', 11.25, 75.78], ['https://www.openstreetmap.org/?mlat=9.70&mlon=76.68#map=16/9.70/76.68', 9.7, 76.68], ['geo:10.5,76.2', 10.5, 76.2], [P.shareUrl('10.015900,76.341900'), 10.0159, 76.3419]]
  for (const [t, lat, lng] of ok) assert.deepEqual(P.readPlace(t), { lat, lng }, t)
  for (const t of ['Kakkanad, Kochi', 'https://maps.app.goo.gl/abc123', '95.5,76.2', '', 'P-101 12']) assert.equal(P.readPlace(t), null, t)
  assert.equal(P.shareUrl('10.015900,76.341900'), 'https://www.google.com/maps/search/?api=1&query=10.0159,76.3419')
  assert.equal(P.shareUrl('javascript:1'), '')
})

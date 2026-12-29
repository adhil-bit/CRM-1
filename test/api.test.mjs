import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import worker from '../worker/index.js'
import { openD1 } from '../worker/d1-local.mjs'
import { firstInvite } from '../worker/dev-server.mjs'

const DB = openD1(), key = () => randomBytes(32).toString('base64')
const client = () => {
  let cookie = ''
  return async (method, path, body, headers = { 'x-crm': '1' }) => {
    const raw = body instanceof Uint8Array
    const r = await worker.fetch(new Request(`https://crm.test/api${path}`, { method, headers: { ...headers, cookie }, body: raw ? body : body && JSON.stringify(body) }), { DB })
    const set = r.headers.get('set-cookie'); if (set) { cookie = set.split(';')[0]; assert.match(set, /HttpOnly; SameSite=Lax/); assert.match(set, /Secure/) }
    return { status: r.status, body: r.headers.get('content-type') === 'application/json' ? await r.json() : new Uint8Array(await r.arrayBuffer()), headers: r.headers }
  }
}
const admin = client(), site = client(), stranger = client(), k1 = key(), k2 = key()
let me, faisal, project, task

test('first admin sets up once; strangers get nothing', async () => {
  assert.equal((await stranger('GET', '/all')).status, 401)
  const token = await firstInvite(DB)
  assert.equal((await stranger('POST', '/invite/accept', { token: 'a'.repeat(64), email: 'x@x.in', key: k1 })).status, 410)
  assert.equal((await admin('POST', '/invite/accept', { token, name: 'Asha', email: 'Asha@Example.com', key: k1 })).status, 200)
  assert.equal((await stranger('POST', '/invite/accept', { token, email: 'x@x.in', key: k1 })).status, 410)
  const all = await admin('GET', '/all'); me = all.body.me
  assert.equal(all.body.db.team[0].name, 'Asha'); assert.equal(all.body.db.team[0].admin, true)
  assert.ok(!JSON.stringify(all.body).includes('hash'))
})
test('login, wrong password, lockout, cross-site block', async () => {
  const c = client()
  assert.equal((await c('POST', '/login', { email: 'asha@example.com', key: k1 }, {})).status, 403)
  assert.equal((await c('POST', '/login', { email: 'ASHA@example.com', key: k1 })).status, 200)
  assert.equal((await c('GET', '/all')).status, 200)
  assert.equal((await c('POST', '/logout')).status, 200); assert.equal((await c('GET', '/all')).status, 401)
  for (let i = 0; i < 10; i++) assert.equal((await c('POST', '/login', { email: 'no@example.com', key: k2 })).status, 401)
  assert.equal((await c('POST', '/login', { email: 'no@example.com', key: k2 })).status, 429)
})
test('records are checked, saved and logged', async () => {
  assert.match((await admin('POST', '/projects', { name: ' ' })).body.error, /project name/)
  assert.equal((await admin('POST', '/projects', { name: 'A', budget: -1 })).status, 400)
  assert.equal((await admin('POST', '/projects', { name: 'A', status: 'Hacked' })).status, 400)
  assert.equal((await admin('POST', '/projects', { name: 'A', client: 'missing' })).status, 409)
  project = (await admin('POST', '/projects', { name: 'Villa', quoted: 500, members: [me], id: 'mine', evil: 1 })).body
  assert.notEqual(project.id, 'mine'); assert.deepEqual(project.members, [me])
  task = (await admin('POST', '/tasks', { title: 'T', project: project.id })).body
  const done = (await admin('PATCH', `/tasks/${task.id}`, { status: 'Completed' })).body
  assert.equal(done.progress, 100); assert.ok(done.completed_on); assert.equal(done.title, 'T')
  const { db } = (await admin('GET', '/all')).body
  assert.equal(db.events[0].new_status, 'Completed'); assert.equal(db.tasks[0].milestone, false)
})
test('an employee only reaches the sections they were given', async () => {
  faisal = (await admin('POST', '/team', { name: 'Faisal', email: 'faisal@example.com' })).body
  const { token } = (await admin('POST', `/team/${faisal.id}/invite`)).body
  assert.equal((await site('POST', '/invite/accept', { token, email: 'other@example.com', key: k2 })).status, 400)
  assert.equal((await site('POST', '/invite/accept', { token, email: 'faisal@example.com', key: k2 })).status, 200)
  let d = (await site('GET', '/all')).body.db
  assert.equal(d.projects.length, 0); assert.deepEqual(d.team.map((t) => t.name), ['Faisal'])
  await admin('PATCH', `/team/${faisal.id}`, { access: { tasks: 'edit', visits: 'view', nonsense: 'edit' }, role: 'Site supervisor' })
  await admin('POST', '/finance', { description: 'Advance', type: 'Payment received', amount: 100, date: '2026-12-29', project: project.id })
  await admin('POST', '/salaries', { employee: faisal.id, basic: 28000 })
  d = (await site('GET', '/all')).body.db
  assert.equal(d.tasks.length, 1); assert.equal(d.projects.length, 1); assert.equal(d.finance.length, 0); assert.equal(d.salaries.length, 0); assert.equal(d.events.length, 1)
  assert.equal((await site('PATCH', `/tasks/${task.id}`, { status: 'In Progress' })).status, 200)
  for (const [m, p, b] of [['POST', '/visits', { purpose: 'x', date: '2026-12-29' }], ['PATCH', `/projects/${project.id}`, { quoted: 1 }], ['DELETE', `/projects/${project.id}`], ['PATCH', `/team/${faisal.id}`, { admin: true }], ['POST', '/salaries', { employee: me, basic: 1 }], ['POST', `/team/${me}/invite`]]) assert.equal((await site(m, p, b)).status, 403, `${m} ${p}`)
})
test('a visit keeps its map pin and refuses a broken one', async () => {
  const v = (await admin('POST', '/visits', { purpose: 'Check', date: '2026-12-30', pin: '10.015900,76.341900' })).body
  assert.equal(v.pin, '10.015900,76.341900')
  assert.equal((await admin('PATCH', `/visits/${v.id}`, { pin: '"><script>' })).status, 400)
  assert.equal((await admin('PATCH', `/visits/${v.id}`, { pin: '' })).body.pin, null)
})
test('files are private and survive a round trip', async () => {
  const data = new Uint8Array(randomBytes(2500000))
  const f = (await admin('POST', `/files?tbl=projects&record=${project.id}&name=plan%22.pdf`, data)).body
  assert.equal(f.size, data.length)
  const back = await admin('GET', `/files/${f.id}`)
  assert.deepEqual(back.body, data); assert.match(back.headers.get('content-disposition'), /^attachment/)
  assert.equal((await site('GET', `/files/${f.id}`)).status, 404)
  assert.equal((await site('POST', `/files?tbl=projects&record=${project.id}&name=a`, data)).status, 403)
  assert.equal((await admin('POST', `/files?tbl=projects&record=${project.id}&name=big`, new Uint8Array(4200000))).status, 413)
  assert.equal((await site('POST', `/files?tbl=tasks&record=${task.id}&name=a.txt`, data.slice(0, 9))).status, 200)
})
test('payroll uses the salary record and allows one per month', async () => {
  const p = (await admin('POST', '/payroll', { employee: faisal.id, month: '2026-12', paid: 100 })).body
  assert.equal(p.basic, 28000); assert.ok(p.date)
  assert.match((await admin('POST', '/payroll', { employee: faisal.id, month: '2026-12' })).body.error, /already has a payroll/)
  assert.match((await admin('POST', '/salaries', { employee: faisal.id, basic: 5 })).body.error, /already has a salary/)
  assert.match((await admin('DELETE', `/team/${faisal.id}`)).body.error, /salary history/)
})
test('admin protection, switching access off, deletes', async () => {
  assert.match((await admin('PATCH', `/team/${me}`, { admin: false })).body.error, /at least one active admin/)
  assert.match((await admin('DELETE', `/team/${me}`)).body.error, /at least one active admin/)
  await admin('PATCH', `/team/${faisal.id}`, { active: false }); assert.equal((await site('GET', '/all')).status, 401)
  assert.equal((await site('POST', '/login', { email: 'faisal@example.com', key: k2 })).status, 200)
  assert.equal((await site('GET', '/all')).status, 403)
  const temp = (await admin('POST', '/team', { name: 'Temp' })).body
  await admin('PATCH', `/projects/${project.id}`, { members: [me, temp.id] })
  assert.equal((await admin('DELETE', `/team/${temp.id}`)).status, 200)
  assert.deepEqual((await admin('GET', '/all')).body.db.projects[0].members, [me])
  await admin('DELETE', `/projects/${project.id}`)
  const { db } = (await admin('GET', '/all')).body
  assert.equal(db.projects.length, 0); assert.equal(db.tasks[0].project, null); assert.equal(db.files.length, 1)
  assert.equal((await DB.prepare('SELECT count(*) AS n FROM file_parts').first()).n, 1)
  assert.equal((await admin('POST', '/sessions', {})).status, 404); assert.equal((await admin('GET', '/constructor')).status, 404)
})

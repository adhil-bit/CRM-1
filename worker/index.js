// The API. Runs on Cloudflare Workers with a D1 database bound as DB. Every request is checked here, never only in the page.
import { ENTITIES } from '../src/lib/schema.js'
import { LOGGED, MAX_FILE, MESSAGES as M, can, canRead, canWrite, isMember, prepare } from '../src/lib/rules.js'
import { SCHEMA } from './schema.js'

const DAY = 86400000, SESSION = 30 * DAY, INVITE = 7 * DAY, PART = 1000000
const ready = new WeakMap()
class Stop extends Error { constructor(status, message) { super(message); this.status = status } }

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0 }
const emailOf = (v) => String(v || '').trim().toLowerCase().slice(0, 200)

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : json({ error: 'Not found.' }, 404)
    try {
      if (!env.DB) throw new Stop(500, 'The database is not connected yet. Bind a D1 database named DB to this Worker.')
      if (req.method !== 'GET' && req.headers.get('x-crm') !== '1') throw new Stop(403, 'Request refused.') // blocks forms on other sites
      if (!ready.has(env.DB)) ready.set(env.DB, env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q))).catch((e) => { ready.delete(env.DB); throw e }))
      await ready.get(env.DB)
      return await route(req, env.DB, url)
    } catch (e) {
      if (e instanceof Stop) return json({ error: e.message }, e.status)
      const m = String(e?.message || e)
      if (/UNIQUE/.test(m)) return json({ error: /payroll/.test(m) ? M.payrollTwice : /salaries/.test(m) ? M.salaryTwice : /team|logins/.test(m) ? 'Another employee already uses that email.' : M.exists }, 409)
      if (/FOREIGN KEY/.test(m)) return json({ error: 'A linked record was deleted. Reload the page and try again.' }, 409)
      console.error(e)
      return json({ error: 'Something went wrong on the server. Try again.' }, 500)
    }
  },
}
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } })
const cookie = (req, token, age) => {
  const local = ['localhost', '127.0.0.1'].includes(new URL(req.url).hostname)
  return { 'set-cookie': `crm=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${local ? '' : '; Secure'}` }
}
async function body(req) {
  if (Number(req.headers.get('content-length')) > 500000) throw new Stop(413, 'That is too much text.')
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Stop(400, 'The request was not readable.')
  return b
}
const toRow = (entity, r) => {
  if (!r) return r
  for (const x of ENTITIES[entity].fields) { if (x.t === 'refs') r[x.k] = JSON.parse(r[x.k] || '[]'); else if (x.t === 'bool') r[x.k] = !!r[x.k] }
  if (entity === 'team') { r.access = JSON.parse(r.access || '{}'); r.active = !!r.active; r.admin = !!r.admin }
  return r
}
const toDb = (v) => typeof v === 'boolean' ? Number(v) : v !== null && typeof v === 'object' ? JSON.stringify(v) : v ?? null

async function who(req, DB) {
  const token = /(?:^|;\s*)crm=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '')?.[1]
  const row = token && await DB.prepare('SELECT t.* FROM sessions s JOIN team t ON t.id = s.team_id WHERE s.token = ? AND s.expires > ?').bind(await sha(token), Date.now()).first()
  if (!row) throw new Stop(401, 'Sign in to continue.')
  const me = toRow('team', row)
  if (!me.active) throw new Stop(403, 'Your access is turned off. Ask an admin.')
  return { me, token }
}
async function startSession(req, DB, teamId) {
  const token = random()
  await DB.batch([DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()), DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await sha(token), teamId, Date.now() + SESSION)])
  return json({ ok: true }, 200, cookie(req, token, SESSION / 1000))
}
async function findInvite(DB, token) {
  const r = /^[0-9a-f]{64}$/.test(token || '') && await DB.prepare('SELECT i.token, i.team_id, t.name, t.email FROM invites i JOIN team t ON t.id = i.team_id WHERE i.token = ? AND i.expires > ? AND t.active = 1').bind(await sha(token), Date.now()).first()
  if (!r) throw new Stop(410, 'This link has expired or was already used. Ask an admin for a new one.')
  return r
}

async function route(req, DB, url) {
  const [, , a, b, c] = url.pathname.split('/'), m = req.method

  if (a === 'login' && m === 'POST') {
    const { email: e, key } = await body(req), email = emailOf(e)
    const t = await DB.prepare('SELECT count, until FROM tries WHERE email = ?').bind(email).first()
    if (t && t.count >= 10 && t.until > Date.now()) throw new Stop(429, 'Too many wrong tries. Wait 15 minutes and try again.')
    const u = await DB.prepare('SELECT * FROM logins WHERE email = ?').bind(email).first()
    const hash = await sha(`${u?.salt || 'none'}:${String(key)}`)
    if (!u || !same(hash, u.hash)) {
      await DB.prepare('INSERT INTO tries VALUES (?1, 1, ?2) ON CONFLICT(email) DO UPDATE SET count = CASE WHEN until < ?3 THEN 1 ELSE count + 1 END, until = ?2').bind(email, Date.now() + 900000, Date.now()).run()
      throw new Stop(401, 'Wrong email or password.')
    }
    await DB.prepare('DELETE FROM tries WHERE email = ?').bind(email).run()
    return startSession(req, DB, u.team_id)
  }
  if (a === 'invite' && b === 'check' && m === 'POST') { const i = await findInvite(DB, (await body(req)).token); return json({ name: i.name, email: i.email }) }
  if (a === 'invite' && b === 'accept' && m === 'POST') {
    const x = await body(req), i = await findInvite(DB, x.token), email = emailOf(i.email || x.email)
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Stop(400, 'Check the email address.')
    if (!/^[A-Za-z0-9+/]{43}=$/.test(x.key || '') || emailOf(x.email) !== email) throw new Stop(400, 'Enter a password.')
    const salt = random(), hash = await sha(`${salt}:${x.key}`)
    await DB.batch([
      DB.prepare('DELETE FROM invites WHERE token = ?').bind(i.token),
      DB.prepare('UPDATE team SET email = ?, name = ? WHERE id = ?').bind(email, i.email ? i.name : String(x.name || i.name).trim().slice(0, 100) || i.name, i.team_id),
      DB.prepare('DELETE FROM sessions WHERE team_id = ?').bind(i.team_id),
      DB.prepare('INSERT INTO logins VALUES (?1, ?2, ?3, ?4) ON CONFLICT(team_id) DO UPDATE SET email = ?2, salt = ?3, hash = ?4').bind(i.team_id, email, salt, hash),
    ])
    return startSession(req, DB, i.team_id)
  }

  const { me, token } = await who(req, DB)
  if (a === 'logout' && m === 'POST') { await DB.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha(token)).run(); return json({ ok: true }, 200, cookie(req, '', 0)) }
  if (a === 'all' && m === 'GET') return json({ me: me.id, db: await everything(DB, me) })
  if (a === 'team' && c === 'invite' && m === 'POST') {
    if (!me.admin) throw new Stop(403, 'Only an admin can do that.')
    const t = await DB.prepare('SELECT * FROM team WHERE id = ?').bind(b).first()
    if (!t) throw new Stop(404, M.gone)
    if (!t.email) throw new Stop(400, 'Add their email first, then create the link.')
    if (!t.active) throw new Stop(400, 'Turn their access on first.')
    const link = random()
    await DB.prepare('INSERT INTO invites VALUES (?1, ?2, ?3) ON CONFLICT(team_id) DO UPDATE SET token = ?1, expires = ?3').bind(await sha(link), b, Date.now() + INVITE).run()
    return json({ token: link })
  }
  if (a === 'files') return files(req, DB, url, me, b, m)

  if (!Object.hasOwn(ENTITIES, a)) throw new Stop(404, 'Not found.')
  if (!canWrite(me, a)) throw new Stop(403, 'You do not have access to do that. Ask an admin.')
  const salary = (e) => a === 'payroll' && e ? DB.prepare('SELECT basic, allowances FROM salaries WHERE employee = ?').bind(String(e)).first() : null
  const tidy = async (before, patch) => { const s = await salary(patch.employee ?? before?.employee); try { return prepare(a, before, patch, s) } catch (e) { throw new Stop(400, e.message) } }

  if (m === 'POST' && !b) {
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...await tidy(null, await body(req)) }, keys = Object.keys(row)
    await DB.prepare(`INSERT INTO "${a}" (${keys.map((k) => `"${k}"`)}) VALUES (${keys.map(() => '?')})`).bind(...keys.map((k) => toDb(row[k]))).run()
    return json(row)
  }
  const before = b && toRow(a, await DB.prepare(`SELECT * FROM "${a}" WHERE id = ?`).bind(b).first())
  if (!before) throw new Stop(404, M.gone)
  const otherAdmins = async () => (await DB.prepare('SELECT count(*) AS n FROM team t JOIN logins l ON l.team_id = t.id WHERE t.admin = 1 AND t.active = 1 AND t.id <> ?').bind(b).first()).n

  if (m === 'PATCH') {
    const row = await tidy(before, await body(req)), keys = Object.keys(row)
    if (a === 'team' && before.admin && before.active && !(row.admin && row.active) && !await otherAdmins()) throw new Stop(400, M.lastAdmin)
    const work = [DB.prepare(`UPDATE "${a}" SET ${keys.map((k) => `"${k}" = ?`)} WHERE id = ?`).bind(...keys.map((k) => toDb(row[k])), b)]
    if (LOGGED.includes(a) && row.status !== before.status) work.push(DB.prepare('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), new Date().toISOString(), a, b, row.name || row.title, before.status, row.status))
    if (a === 'team' && !row.active) work.push(DB.prepare('DELETE FROM sessions WHERE team_id = ?').bind(b), DB.prepare('DELETE FROM invites WHERE team_id = ?').bind(b))
    await DB.batch(work)
    return json({ ...before, ...row })
  }
  if (m === 'DELETE') {
    const work = []
    if (a === 'team') {
      if (before.admin && before.active && !await otherAdmins()) throw new Stop(400, M.lastAdmin)
      const used = await DB.prepare('SELECT (SELECT count(*) FROM payroll WHERE employee = ?1) + (SELECT count(*) FROM salaries WHERE employee = ?1) + (SELECT count(*) FROM advances WHERE employee = ?1) AS n').bind(b).first()
      if (used.n) throw new Stop(409, M.history)
      for (const [t, k] of [['tasks', 'others'], ['projects', 'members']]) work.push(DB.prepare(`UPDATE ${t} SET ${k} = (SELECT json_group_array(value) FROM json_each(${t}.${k}) WHERE value <> ?1) WHERE instr(${k}, ?1) > 0`).bind(b))
    }
    work.push(DB.prepare('DELETE FROM files WHERE tbl = ? AND record_id = ?').bind(a, b), DB.prepare(`DELETE FROM "${a}" WHERE id = ?`).bind(b))
    await DB.batch(work)
    return json({ ok: true })
  }
  throw new Stop(405, 'Not allowed.')
}

async function everything(DB, me) {
  const names = [...Object.keys(ENTITIES), 'files', 'events'], db = Object.fromEntries(names.map((n) => [n, []]))
  const read = names.filter((n) => n === 'files' || n === 'events' ? isMember(me) : canRead(me, n))
  if (read.length) {
    const out = await DB.batch(read.map((n) => DB.prepare(`SELECT * FROM "${n}" ORDER BY created_at${n === 'events' ? ' DESC LIMIT 500' : ''}`)))
    read.forEach((n, i) => { db[n] = ENTITIES[n] ? out[i].results.map((r) => toRow(n, r)) : out[i].results.filter((r) => can(me, ENTITIES[r.tbl]?.section)) })
  }
  if (me.admin) { const l = new Set((await DB.prepare('SELECT team_id FROM logins').all()).results.map((x) => x.team_id)); for (const t of db.team) t.has_login = l.has(t.id) }
  if (!db.team.length) db.team = [me]
  return db
}

async function files(req, DB, url, me, id, m) {
  if (m === 'POST' && !id) {
    const tbl = url.searchParams.get('tbl'), record = url.searchParams.get('record') || '', name = (url.searchParams.get('name') || 'file').replace(/[\u0000-\u001f/\\]/g, '_').slice(0, 200)
    if (!Object.hasOwn(ENTITIES, tbl) || !ENTITIES[tbl].files || !can(me, ENTITIES[tbl].section, 'edit')) throw new Stop(403, 'You do not have access to do that. Ask an admin.')
    if (Number(req.headers.get('content-length')) > MAX_FILE) throw new Stop(413, 'That file is over 4 MB.')
    if (!await DB.prepare(`SELECT 1 FROM "${tbl}" WHERE id = ?`).bind(record).first()) throw new Stop(404, M.gone)
    const data = await req.arrayBuffer()
    if (data.byteLength > MAX_FILE) throw new Stop(413, 'That file is over 4 MB.')
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), tbl, record_id: record, name, size: data.byteLength }
    const work = [DB.prepare('INSERT INTO files VALUES (?, ?, ?, ?, ?, ?)').bind(...Object.values(row))]
    for (let at = 0, n = 0; at < data.byteLength; at += PART, n++) work.push(DB.prepare('INSERT INTO file_parts VALUES (?, ?, ?)').bind(row.id, n, data.slice(at, at + PART)))
    await DB.batch(work)
    return json(row)
  }
  const f = id && await DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first()
  if (!f || !can(me, ENTITIES[f.tbl]?.section, m === 'DELETE' ? 'edit' : 'view')) throw new Stop(404, 'File not found.')
  if (m === 'DELETE') { await DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run(); return json({ ok: true }) }
  if (m !== 'GET') throw new Stop(405, 'Not allowed.')
  const parts = (await DB.prepare('SELECT data FROM file_parts WHERE file_id = ? ORDER BY n').bind(id).all()).results
  return new Response(new Blob(parts.map((p) => new Uint8Array(p.data))), { headers: { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (x) => `%${x.charCodeAt(0).toString(16)}`)}`, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' } })
}

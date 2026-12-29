// Local server for "npm run dev": the website from dist/ and the real API on a local SQLite file in .data/.
import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import worker from './index.js'
import { openD1 } from './d1-local.mjs'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' }
export async function start(port, dbPath = '.data/crm.sqlite') {
  if (dbPath !== ':memory:') mkdirSync('.data', { recursive: true })
  const DB = openD1(dbPath)
  const ASSETS = { async fetch(req) {
    const path = normalize(new URL(req.url).pathname).replace(/^(\.\.[/\\])+/, ''), file = join('dist', path === '/' ? 'index.html' : path)
    return existsSync(file) && extname(file) ? new Response(readFileSync(file), { headers: { 'content-type': TYPES[extname(file)] || 'application/octet-stream' } }) : new Response('Not found', { status: 404 })
  } }
  const server = createServer(async (q, s) => {
    const parts = []
    for await (const p of q) parts.push(p)
    const r = await worker.fetch(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) }), { DB, ASSETS })
    s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()))
  })
  await new Promise((done) => server.listen(port, '127.0.0.1', done))
  await fetch(`http://127.0.0.1:${port}/api/all`)
  if (!await DB.prepare('SELECT 1 FROM logins').first()) console.log(`First run. Create the admin login here: http://localhost:${port}/#invite-${await firstInvite(DB)}`)
  console.log(`Open http://localhost:${port}`)
  return { server, DB }
}
/** Makes the first admin and a one-time link to set their password. */
export async function firstInvite(DB) {
  const token = randomBytes(32).toString('hex')
  for (const q of firstInviteSql(token)) await DB.prepare(q).run()
  return token
}
export function firstInviteSql(token) {
  const id = randomUUID(), hash = createHash('sha256').update(token).digest('hex')
  return [
    `INSERT INTO team (id, created_at, name, admin, role) VALUES ('${id}', '${new Date().toISOString()}', 'Admin', 1, 'Admin')`,
    `INSERT INTO invites (token, team_id, expires) VALUES ('${hash}', '${id}', ${Date.now() + 7 * 86400000})`,
  ]
}

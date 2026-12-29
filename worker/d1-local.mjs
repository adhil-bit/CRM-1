// A stand-in for Cloudflare D1 on top of Node's built-in SQLite, for local development and tests.
import { DatabaseSync } from 'node:sqlite'
export function openD1(path = ':memory:') {
  const db = new DatabaseSync(path)
  const stmt = (sql, args = []) => {
    const run = () => {
      const s = db.prepare(sql), a = args.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x))
      return { results: s.all(...a).map((r) => ({ ...r })) }
    }
    return { bind: (...a) => stmt(sql, a), run: async () => run(), all: async () => run(), first: async () => run().results[0] ?? null, now: run }
  }
  return { prepare: (sql) => stmt(sql), async batch(list) { db.exec('BEGIN'); try { const r = list.map((s) => s.now()); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } } }
}

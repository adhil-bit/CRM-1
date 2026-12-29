// Database tables, built from the same field list the forms use. Created automatically on the first request.
import { ENTITIES } from '../src/lib/schema.js'

const KEEP = new Set(['payroll', 'salaries', 'advances']) // salary history protects the employee record
const column = (entity, x) => {
  const need = x.req ? ' NOT NULL' : ''
  if (x.t === 'money' || x.t === 'num') return `"${x.k}" REAL${need}`
  if (x.t === 'bool') return `"${x.k}" INTEGER NOT NULL DEFAULT 0`
  if (x.t === 'refs') return `"${x.k}" TEXT NOT NULL DEFAULT '[]'`
  if (x.t === 'ref') return `"${x.k}" TEXT${need} REFERENCES "${x.ref}"("id") ON DELETE ${KEEP.has(entity) ? 'RESTRICT' : 'SET NULL'}`
  return `"${x.k}" TEXT${need}`
}
const order = ['team', 'project_types', 'clients', 'projects', 'tasks', 'visits', 'suppliers', 'materials', 'finance', 'salaries', 'advances', 'payroll']
const extra = {
  team: ['"active" INTEGER NOT NULL DEFAULT 1', '"admin" INTEGER NOT NULL DEFAULT 0', '"role" TEXT', `"access" TEXT NOT NULL DEFAULT '{}'`],
  tasks: ['"completed_on" TEXT'],
  payroll: ['UNIQUE ("employee", "month")'],
  salaries: ['UNIQUE ("employee")'],
}
export const SCHEMA = [
  ...order.map((t) => `CREATE TABLE IF NOT EXISTS "${t}" ("id" TEXT PRIMARY KEY, "created_at" TEXT NOT NULL, ${[...ENTITIES[t].fields.map((x) => column(t, x)), ...(extra[t] || [])].join(', ')})`),
  'CREATE UNIQUE INDEX IF NOT EXISTS "project_types_name" ON "project_types" (lower("name"))',
  'CREATE UNIQUE INDEX IF NOT EXISTS "team_email" ON "team" (lower("email")) WHERE "email" IS NOT NULL',
  'CREATE TABLE IF NOT EXISTS "files" ("id" TEXT PRIMARY KEY, "created_at" TEXT NOT NULL, "tbl" TEXT NOT NULL, "record_id" TEXT NOT NULL, "name" TEXT NOT NULL, "size" INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS "files_record" ON "files" ("tbl", "record_id")',
  'CREATE TABLE IF NOT EXISTS "file_parts" ("file_id" TEXT NOT NULL REFERENCES "files"("id") ON DELETE CASCADE, "n" INTEGER NOT NULL, "data" BLOB NOT NULL, PRIMARY KEY ("file_id", "n"))',
  'CREATE TABLE IF NOT EXISTS "events" ("id" TEXT PRIMARY KEY, "created_at" TEXT NOT NULL, "tbl" TEXT NOT NULL, "record_id" TEXT NOT NULL, "title" TEXT, "old_status" TEXT, "new_status" TEXT)',
  'CREATE TABLE IF NOT EXISTS "logins" ("team_id" TEXT PRIMARY KEY REFERENCES "team"("id") ON DELETE CASCADE, "email" TEXT NOT NULL UNIQUE, "salt" TEXT NOT NULL, "hash" TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS "sessions" ("token" TEXT PRIMARY KEY, "team_id" TEXT NOT NULL REFERENCES "team"("id") ON DELETE CASCADE, "expires" INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS "invites" ("token" TEXT PRIMARY KEY, "team_id" TEXT NOT NULL UNIQUE REFERENCES "team"("id") ON DELETE CASCADE, "expires" INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS "tries" ("email" TEXT PRIMARY KEY, "count" INTEGER NOT NULL, "until" INTEGER NOT NULL)',
]

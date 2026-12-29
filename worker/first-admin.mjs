// Prints the SQL that creates the first admin, and the one-time link to set their password.
// Usage: node worker/first-admin.mjs https://your-site.vercel.app
import { randomBytes } from 'node:crypto'
import { firstInviteSql } from './dev-server.mjs'
const token = randomBytes(32).toString('hex')
console.log(`Run in the D1 console:\n\n${firstInviteSql(token).join(';\n')};\n\nThen open (works once, for 7 days, keep it private):\n${process.argv[2] || 'https://YOUR-SITE'}/#invite-${token}`)

// Talks to the Cloudflare API at /api. The session lives in a cookie that page scripts cannot read.
async function call(path, method = 'GET', body, raw) {
  let res
  try {
    res = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: { ...(method === 'GET' ? {} : { 'x-crm': '1' }), ...(body && !raw ? { 'content-type': 'application/json' } : {}) }, body: raw ? body : body && JSON.stringify(body) })
  } catch { throw new Error('No connection. Check your internet and try again.') }
  const json = await res.json().catch(() => null)
  if (!res.ok || !json) throw Object.assign(new Error(json?.error || `The server did not answer properly (${res.status}). Try again.`), { status: res.status })
  return json
}

/** Stretches the password on this device. The real password never leaves the browser. */
export async function passwordKey(email, password) {
  const enc = new TextEncoder()
  const k = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: enc.encode(`studio-crm:${email.trim().toLowerCase()}`) }, k, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export const api = {
  mode: 'live',
  load: () => call('/all'),
  signIn: async (email, password) => call('/login', 'POST', { email: email.trim(), key: await passwordKey(email, password) }),
  signOut: () => call('/logout', 'POST'),
  invite: (token) => call('/invite/check', 'POST', { token }),
  accept: async (token, name, email, password) => call('/invite/accept', 'POST', { token, name, email: email.trim(), key: await passwordKey(email, password) }),
  inviteFor: (teamId) => call(`/team/${teamId}/invite`, 'POST'),
  insert: (t, row) => call(`/${t}`, 'POST', row),
  update: (t, id, patch) => call(`/${t}/${id}`, 'PATCH', patch),
  remove: (t, id) => call(`/${t}/${id}`, 'DELETE'),
  upload: (tbl, record, file) => call(`/files?${new URLSearchParams({ tbl, record, name: file.name })}`, 'POST', file, true),
  fileUrl: async (f) => `/api/files/${f.id}`,
  removeFile: (f) => call(`/files/${f.id}`, 'DELETE'),
}

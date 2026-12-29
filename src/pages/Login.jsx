import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { STUDIO } from '../store.jsx'

function useSubmit(fn) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  return [busy, error, async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try { await fn(new FormData(e.target)) } catch (x) { setError(x.message) }
    setBusy(false)
  }]
}
export function SignIn({ onDone }) {
  const [busy, error, submit] = useSubmit(async (f) => { await api.signIn(f.get('email'), f.get('password')); onDone() })
  return <div className="gate"><form onSubmit={submit}>
    <h1>{STUDIO}</h1>
    <label>Email<input name="email" type="email" autoComplete="username" required autoFocus /></label>
    <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    <p className="hint">New here, or forgot your password? Ask your admin for a login link.</p>
  </form></div>
}
export function Invite({ token }) {
  const [who, setWho] = useState(null), [bad, setBad] = useState('')
  useEffect(() => { api.invite(token).then(setWho, (e) => setBad(e.message)) }, [token])
  const [busy, error, submit] = useSubmit(async (f) => {
    if (f.get('password') !== f.get('again')) throw new Error('The two passwords are different.')
    await api.accept(token, f.get('name'), who.email || f.get('email'), f.get('password'))
    history.replaceState(null, '', location.pathname); location.reload()
  })
  if (bad) return <div className="gate"><h1>Link not valid</h1><p>{bad}</p><a href="#dashboard">Go to sign in</a></div>
  if (!who) return <div className="gate"><p>Checking your link…</p></div>
  return <div className="gate"><form onSubmit={submit}>
    <h1>Set up your login</h1>
    {who.email ? <p>{who.name}, choose a password for {who.email}.</p> : <label>Your name<input name="name" autoComplete="name" required /></label>}
    <input className="hide" type="email" name={who.email ? 'known' : 'unused'} autoComplete="username" value={who.email || ''} readOnly tabIndex={-1} aria-hidden />
    {!who.email && <label>Email<input name="email" type="email" autoComplete="username" required /></label>}
    <label>Password<input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>At least 10 characters.</small></label>
    <label>Password again<input name="again" type="password" autoComplete="new-password" minLength={10} required /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save and sign in'}</button>
  </form></div>
}

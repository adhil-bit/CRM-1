import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LuLayoutDashboard, LuUsers, LuHouse, LuListChecks, LuMapPin, LuPackage, LuTruck, LuWallet, LuBanknote, LuChartColumn, LuUserCog, LuMenu, LuSun, LuMoon, LuLogOut, LuDatabase } from 'react-icons/lu'
import { STUDIO, Store, useStore } from './store.jsx'
import { isMember } from './lib/rules.js'
import { initials } from './lib/format.js'
import { CloseButton, Dialog, Question, useBusy } from './ui/kit.jsx'
import RecordForm from './ui/RecordForm.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Reports from './pages/Reports.jsx'
import { Clients, Finance, Materials, NoAccess, Payroll, Projects, Suppliers, Tasks, Team, Visits } from './pages/Sections.jsx'
import { Invite, SignIn } from './pages/Login.jsx'
import 'leaflet/dist/leaflet.css'
import './app.css'

const NAV = [
  [null, [['dashboard', 'Dashboard', LuLayoutDashboard, Dashboard]]],
  ['Work', [['clients', 'Clients', LuUsers, Clients], ['projects', 'Projects', LuHouse, Projects], ['tasks', 'Tasks', LuListChecks, Tasks], ['visits', 'Site visits', LuMapPin, Visits]]],
  ['Supply', [['materials', 'Materials', LuPackage, Materials], ['suppliers', 'Suppliers', LuTruck, Suppliers]]],
  ['Money', [['finance', 'Finance', LuWallet, Finance], ['payroll', 'Payroll', LuBanknote, Payroll], ['reports', 'Reports', LuChartColumn, Reports]]],
  ['People', [['team', 'Team', LuUserCog, Team]]],
]
const PAGES = Object.fromEntries(NAV.flatMap(([, x]) => x).map((x) => [x[0], x]))
const readHash = () => location.hash.slice(1) || 'dashboard'
function useHash() {
  const [h, set] = useState(readHash)
  useEffect(() => { const f = () => { set(readHash()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h
}
function useTheme() {
  const start = () => { try { return localStorage.getItem('studio-crm.theme') } catch { return null } }
  const [t, set] = useState(() => start() || document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  useEffect(() => { document.documentElement.dataset.look = t }, [t])
  return [t, () => { const n = t === 'dark' ? 'light' : 'dark'; set(n); try { localStorage.setItem('studio-crm.theme', n) } catch { /* not remembered */ } }]
}

function Shell({ theme, flip }) {
  const s = useStore(), hash = useHash(), [menu, setMenu] = useState(false), [busy, run] = useBusy()
  const route = PAGES[hash.split('-')[0]] ? hash : 'dashboard', base = route.split('-')[0]
  const member = isMember(s.me)
  const ok = (k) => k === 'dashboard' || (k === 'team' ? member : s.can(k))
  const groups = NAV.map(([g, x]) => [g, x.filter(([k]) => ok(k))]).filter(([, x]) => x.length)
  useEffect(() => { setMenu(false); document.title = base === 'dashboard' ? STUDIO : `${PAGES[base][1]}, ${STUDIO}` }, [base])
  const link = ([k, label, I]) => <a key={k} href={`#${k}`} aria-current={k === base ? 'page' : undefined}><I aria-hidden />{label}</a>
  const nav = <>{groups.map(([g, x]) => <div key={g || 'top'} className="group">{g && <p>{g}</p>}{x.map(link)}</div>)}</>
  const Page = !member ? NoAccess : ok(base) ? PAGES[base][3] : NoAccess
  const data = async (kind) => {
    if (await s.ask(kind === 'empty' ? { title: 'Remove the sample data?', text: 'Everything in this demo is deleted and you start with an empty studio.', yes: 'Start empty', danger: true } : { title: 'Bring back the sample data?', text: 'This replaces everything you entered in this demo.', yes: 'Restore sample', danger: true })) run(async () => { await s.reset(kind); s.toast('Done') })
  }
  const user = <div className="user"><i aria-hidden>{initials(s.me.name)}</i><span><b>{s.me.name}</b><small>{s.me.admin ? 'Admin' : s.me.role || 'Employee'}</small></span>
    <button type="button" className="icon" onClick={flip} aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'}>{theme === 'dark' ? <LuSun /> : <LuMoon />}</button>
    {s.mode === 'live' && <button type="button" className="icon" aria-label="Sign out" disabled={busy} onClick={() => run(s.signOut)}><LuLogOut /></button>}</div>
  return (
    <div className="app">
      <aside className="side"><a className="brand" href="#dashboard"><Mark />{STUDIO}</a><nav aria-label="Main">{nav}</nav>{user}</aside>
      <header className="topbar"><a className="brand" href="#dashboard"><Mark />{STUDIO}</a><button type="button" className="icon" aria-label="Open menu" onClick={() => setMenu(true)}><LuMenu /></button></header>
      <main key={base}>
        {s.mode === 'demo' && <p className="demo"><LuDatabase aria-hidden /><span>Demo with made-up data. Changes stay in this browser.</span><button type="button" onClick={() => data('empty')}>Start empty</button><button type="button" onClick={() => data('sample')}>Restore sample</button></p>}
        <Page route={route} />
      </main>
      <nav className="bottom" aria-label="Quick">{['dashboard', 'projects', 'tasks', 'finance'].filter(ok).map((k) => link(PAGES[k]))}<button type="button" onClick={() => setMenu(true)}><LuMenu aria-hidden />More</button></nav>
      {menu && <Dialog className="drawer" label="Menu" onClose={() => setMenu(false)}><div className="side"><div className="brand"><Mark />{STUDIO}<span className="gap" /><CloseButton onClick={() => setMenu(false)} /></div><nav aria-label="All sections" onClick={(e) => e.target.closest('a') && setMenu(false)}>{nav}</nav>{user}</div></Dialog>}
      <RecordForm /><Question />
    </div>
  )
}
export const Mark = () => <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden><path d="M5 27V5h22v22H16M5 16h11v4" fill="none" stroke="var(--brass)" strokeWidth="3" /></svg>

function App() {
  const [theme, flip] = useTheme(), hash = useHash()
  if (!__DEMO__ && hash.startsWith('invite-')) return <Invite token={hash.slice(7)} />
  return <Store fallback={(error, retry) => error?.status === 401 ? <SignIn onDone={retry} /> : <div className="gate">{error ? <><h1>Could not open {STUDIO}</h1><p>{error.message}</p><button className="primary" onClick={retry}>Try again</button></> : <p>Opening {STUDIO}…</p>}</div>}><Shell theme={theme} flip={flip} /></Store>
}
createRoot(document.getElementById('root')).render(<App />)

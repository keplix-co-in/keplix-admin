import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ROLE } from '../lib/format'

const ICON = {
  dashboard: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  garages: 'M3 9l2-5h14l2 5M3 9v11h18V9M3 9h18M9 20v-6h6v6',
  plans: 'M3 6h18v12H3zM3 10h18M7 15h4',
  team: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0',
  audit: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  payments: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  support: 'M4 5h16v11H9l-5 4z',
  announcements: 'M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
}
const LINKS = [
  ['dashboard', '/', 'Dashboard', 'garages.read'],
  ['garages', '/garages', 'Garages', 'garages.read'],
  ['plans', '/plans', 'Plans', 'garages.read'],
  ['payments', '/payments', 'Plan payments', 'payments.read'],
  ['team', '/team', 'KEPLIX team', 'team.read'],
  ['audit', '/audit', 'Audit log', 'audit.read'],
]
const LATER = [
  ['support', '/support', 'Support'],
  ['announcements', '/announcements', 'Announcements'],
  ['settings', '/settings', 'Platform settings'],
]

const Item = ({ icon, to, children, onClick }) => (
  <NavLink to={to} end={to === '/'} onClick={onClick} className={({ isActive }) => `flex min-h-11 items-center gap-2.5 rounded-[10px] px-2.5 text-sm ${isActive ? 'bg-[#e6e9f0] font-semibold text-ink' : 'font-medium text-[#e6e9f0] hover:bg-[#1d222e]'}`}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={ICON[icon]} /></svg>
    {children}
  </NavLink>
)

export default function Layout() {
  const { me, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="absolute -top-20 left-2 z-10 rounded-lg bg-white p-3 font-semibold focus:top-2">Skip to the page</a>
      <aside className="flex flex-col gap-4 bg-ink px-3 py-3 text-[#e6e9f0] lg:sticky lg:top-0 lg:h-screen lg:w-[232px] lg:shrink-0 lg:overflow-y-auto lg:py-4.5">
        <div className="flex items-center justify-between gap-2 px-2 lg:flex-col lg:items-start lg:border-b lg:border-[#262c3a] lg:pb-3.5">
          <span className="font-head text-lg font-bold tracking-tight">KEPLIX admin</span>
          <span className="rounded-md bg-[#5c1d14] px-2 py-0.5 text-xs font-semibold text-[#ffd9d2] max-lg:hidden">Internal, staff only</span>
          <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="min-h-11 rounded-[10px] border border-[#3a4256] px-4 text-sm font-semibold lg:hidden">{open ? 'Close' : 'Menu'}</button>
        </div>
        <div id="menu" className={`flex-1 flex-col gap-4 lg:flex ${open ? 'flex' : 'hidden'}`}>
          <nav aria-label="Admin" className="flex flex-col gap-0.5">
            {LINKS.filter(([, , , perm]) => me.permissions.includes(perm)).map(([k, to, label]) => <Item key={k} icon={k} to={to} onClick={close}>{label}</Item>)}
            <p className="mt-4 px-2.5 pb-1 text-[13px] text-[#a7afc0]">Not set up yet</p>
            {LATER.map(([k, to, label]) => <Item key={k} icon={k} to={to} onClick={close}>{label}</Item>)}
          </nav>
          <div className="mt-auto flex flex-col gap-2 px-2 text-[13px] leading-normal text-[#a7afc0]">
            <p><span className="font-semibold text-[#e6e9f0]">{me.name}</span>, {ROLE[me.role]}. Every change you make here is written to the audit log.</p>
            <button type="button" onClick={signOut} className="min-h-11 rounded-[10px] border border-[#3a4256] text-sm font-semibold text-[#e6e9f0] hover:bg-[#1d222e]">Sign out</button>
          </div>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="flex min-w-0 max-w-[1360px] flex-1 flex-col gap-5 px-4 pt-6 pb-12 outline-none sm:px-8">
        <Outlet />
      </main>
    </div>
  )
}

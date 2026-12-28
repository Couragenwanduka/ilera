import { Adire, Logo, useConfirm } from '@ilera/ui'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { HOSPITAL } from '@/lib/demo/data'
import { toggleNight, useNight } from '@/lib/night'
import { type DeskRole, staffSession, useStaff } from '@/lib/session'
import Icon, { type IconName } from '@/components/icons'
import { Avatar } from '@/components/ui'
import { IncomingCall } from '@/modules/calls'
import { isLive } from '@/lib/config'
import { useUnreadMessages } from '@/modules/messages'
import useMenuCounts from './use-menu-counts'
import PharmacyWindow from './pharmacy-window'

type NavItem = { to: string; label: string; icon: IconName; badge?: string; hot?: boolean }
const NAV: Record<DeskRole, NavItem[]> = {
  Doctor: [
    { to: '/', label: 'Today', icon: 'today' },
    { to: '/emergency', label: 'Emergency', icon: 'emergency', badge: '1', hot: true },
    { to: '/theatre', label: 'Theatre', icon: 'theatre' },
    { to: '/schedule', label: 'Schedule', icon: 'schedule' },
    { to: '/patients', label: 'Patients', icon: 'patients' },
    { to: '/online', label: 'Online visits', icon: 'online', badge: '2' },
    { to: '/results', label: 'Results to review', icon: 'results', badge: '3', hot: true },
    { to: '/orders', label: 'Orders', icon: 'orders' },
    { to: '/ward-meds', label: 'Ward medicines', icon: 'meds' },
    { to: '/referrals', label: 'Referrals', icon: 'referrals' },
    { to: '/messages', label: 'Messages', icon: 'messages', badge: '2' },
  ],
  Nurse: [
    { to: '/nurse', label: 'Shift board', icon: 'shift' },
    { to: '/nurse/emergency', label: 'Emergency', icon: 'emergency', badge: '2', hot: true },
    { to: '/nurse/ambulance', label: 'Ambulance', icon: 'ambulance', badge: '1', hot: true },
    { to: '/nurse/check-in', label: 'Check-in desk', icon: 'checkin', badge: '2' },
    { to: '/nurse/vitals', label: 'Vitals and triage', icon: 'vitals', badge: '4', hot: true },
    { to: '/nurse/ward', label: 'Ward and beds', icon: 'ward' },
    { to: '/nurse/obs', label: 'Ward obs', icon: 'vitals' },
    { to: '/nurse/theatre-prep', label: 'Theatre prep', icon: 'theatre', badge: '1' },
    { to: '/nurse/medicines', label: 'Medicines', icon: 'meds', badge: '12:00' },
    { to: '/nurse/cupboard', label: 'Ward cupboard', icon: 'stock' },
    { to: '/nurse/handover', label: 'Handover', icon: 'handover', badge: '5' },
    { to: '/nurse/messages', label: 'Messages', icon: 'messages', badge: '1' },
  ],
  Pharmacist: [
    { to: '/pharmacy', label: 'Prescriptions', icon: 'meds', badge: '4' },
    { to: '/pharmacy/safety', label: 'Safety checks', icon: 'safety', badge: '1', hot: true },
    { to: '/pharmacy/collect', label: 'Collection desk', icon: 'collect', badge: '5' },
    { to: '/pharmacy/stock', label: 'Stock', icon: 'stock', badge: '3 low' },
    { to: '/pharmacy/restock', label: 'Restock requests', icon: 'restock' },
    { to: '/pharmacy/expiry', label: 'Expiring soon', icon: 'expiry', badge: '6' },
    { to: '/pharmacy/cupboards', label: 'Ward cupboards', icon: 'ward' },
    { to: '/pharmacy/messages', label: 'Messages', icon: 'messages', badge: '1' },
  ],
  Admin: [
    { to: '/admin', label: 'Overview', icon: 'overview' },
    { to: '/admin/money', label: 'Money', icon: 'money' },
    { to: '/admin/staff', label: 'Staff', icon: 'staff', badge: '2 new' },
    { to: '/admin/patients', label: 'Patients', icon: 'patients' },
    { to: '/admin/family-links', label: 'Family links', icon: 'family' },
    { to: '/admin/departments', label: 'Departments', icon: 'depts' },
    { to: '/admin/beds', label: 'Beds', icon: 'ward', badge: '2', hot: true },
    { to: '/admin/beds/release', label: 'Deaths and release', icon: 'family' },
    { to: '/admin/visits', label: 'All visits', icon: 'schedule', badge: '2', hot: true },
    { to: '/admin/stock', label: 'Stock and orders', icon: 'stock', badge: '2', hot: true },
    { to: '/admin/alerts', label: 'Alerts', icon: 'alerts' },
    { to: '/admin/models', label: 'Models', icon: 'vitals' },
    { to: '/admin/partners', label: 'Partners', icon: 'partners', badge: '1', hot: true },
    { to: '/admin/fleet', label: 'Ambulances', icon: 'ambulance', badge: '1', hot: true },
    { to: '/admin/theatres', label: 'Theatres and on call', icon: 'theatre' },
    { to: '/admin/hospitals', label: 'Other hospitals', icon: 'hospitals' },
    { to: '/admin/roles', label: 'Roles and access', icon: 'roles' },
    { to: '/admin/activity', label: 'Activity log', icon: 'activity' },
  ],
  Lab: [
    { to: '/lab', label: 'Bench', icon: 'results', badge: '3', hot: true },
  ],
}
// Each job has its own menu colour, so a shared screen shows whose session it is.
const LOOK: Record<DeskRole, { aside: string; adire: string; text: string; sub: string }> = {
  Doctor: { aside: 'bg-indigo-deep', adire: '#2B3690', text: 'text-[#D3DAFA]', sub: 'text-[#C9D2F5]' },
  Nurse: { aside: 'bg-[#0D3B37]', adire: '#14504A', text: 'text-[#CFE6E2]', sub: 'text-[#B5D3CE]' },
  Pharmacist: { aside: 'bg-[#3B1834]', adire: '#4E2346', text: 'text-[#EBD9E5]', sub: 'text-[#D2B8CA]' },
  Admin: { aside: 'bg-[#15172A]', adire: '#23263E', text: 'text-[#D3DAFA]', sub: 'text-[#A3A8BD]' },
  Lab: { aside: 'bg-[#2E2A12]', adire: '#433D1C', text: 'text-[#ECE6C8]', sub: 'text-[#D2CBA6]' },
}
const ACTIVE: Record<DeskRole, string> = { Doctor: 'text-indigo-deep', Nurse: 'text-[#0D3B37]', Pharmacist: 'text-[#3B1834]', Admin: 'text-[#15172A]', Lab: 'text-[#2E2A12]' }
const AVATAR_KIND = { Doctor: 'patient', Nurse: 'nurse', Pharmacist: 'pharmacy', Admin: 'doctor', Lab: 'pharmacy' } as const
const HOMES = ['/', '/nurse', '/pharmacy', '/admin', '/lab']

// A shared ward computer locks after 2 minutes with no use.
const IDLE_MS = 2 * 60_000

const Shell = () => {
  const confirm = useConfirm()
  const staff = useStaff()
  const night = useNight()
  const navigate = useNavigate()
  const role: DeskRole = staff?.role && staff.role !== 'Crew' ? staff.role : 'Doctor'
  const unread = useUnreadMessages(isLive && role !== 'Admin' && role !== 'Lab').data?.count ?? 0
  const menu = useMenuCounts(isLive && staff?.role !== 'Crew').data
  // Live: every badge is a real count, and a screen with nothing waiting shows none.
  const badge = (n: NavItem) => {
    if (!isLive) return n.badge
    const count = n.icon === 'messages' ? unread : (menu?.counts[n.to] ?? 0)
    if (count <= 0) return undefined
    return n.to === '/pharmacy/stock' ? `${count} low` : n.to === '/admin/staff' ? `${count} new` : n.to === '/nurse/medicines' ? `${count} due` : n.to === '/nurse/obs' ? `${count} late` : String(count)
  }
  const look = LOOK[role]

  useEffect(() => {
    let timer = window.setTimeout(lock, IDLE_MS)
    function lock() { navigate('/sign-in?locked=1') }
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(lock, IDLE_MS) }
    const events = ['pointerdown', 'keydown', 'wheel'] as const
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    return () => { window.clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)) }
  }, [navigate])

  return (
    <div data-role={role} className={`flex min-h-full flex-col lg:flex-row ${night ? 'night' : 'bg-desk'}`}>
      <aside className={`relative flex flex-none flex-col gap-5 overflow-hidden ${look.aside} px-3.5 py-5 text-white lg:sticky lg:top-0 lg:h-screen lg:w-[248px] lg:gap-6 lg:py-6`}>
        <Adire color={look.adire} opacity={0.5} />
        <div className="relative flex items-center gap-2.5 px-2.5">
          <Logo />
          <span className={`ml-auto rounded-md bg-white/12 px-2 py-0.5 text-xs font-semibold ${look.text}`}>{role === 'Pharmacist' ? 'Pharmacy' : role}</span>
        </div>
        <nav aria-label="Main" className="relative flex gap-0.5 overflow-x-auto lg:min-h-0 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto">
          {NAV[role].map((n) => (
            <NavLink key={n.to} to={n.to} end={HOMES.includes(n.to)}
              className={({ isActive }) => `flex h-11 flex-none items-center gap-3 rounded-xl px-3 text-[15px] whitespace-nowrap ${isActive ? `bg-white font-semibold ${ACTIVE[role]}` : `${look.text} hover:bg-white/8`}`}>
              {({ isActive }) => (
                <>
                  <Icon name={n.icon} />{n.label}
                  {isActive ? <span aria-hidden="true" className="ml-auto h-2 w-2 rounded-full bg-kola" />
                    : badge(n) && <span className={`ml-auto rounded-full px-2 text-xs font-semibold ${n.hot ? 'bg-kola text-[#12142B]' : 'bg-white/14 text-white'}`}><span className="sr-only">, </span>{badge(n)}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="relative mt-auto flex flex-col gap-3">
          {role === 'Admin' && (
            <div className="flex flex-col gap-1 rounded-2xl bg-white/8 p-3">
              <span className={`text-[13px] ${look.text}`}>{HOSPITAL} · Enugu</span>
              {isLive ? menu?.hospital && (
                <span className={`text-xs ${look.sub}`}>{menu.hospital.departments} departments · {menu.hospital.staff} staff</span>
              ) : <span className={`text-xs ${look.sub}`}>5 departments · 61 staff</span>}
            </div>
          )}
          {role === 'Pharmacist' && isLive && menu && <PharmacyWindow window={menu.window} look={look} />}
          {role === 'Pharmacist' && !isLive && (
            <div className="flex flex-col gap-1 rounded-2xl bg-white/8 p-3">
              <span className={`flex justify-between text-[13px] ${look.text}`}><span>Ground floor window</span><span className="font-mono">open</span></span>
              <span className={`text-xs ${look.sub}`}>Closes 18:00 · night cover: Ward 2 cupboard</span>
            </div>
          )}
          <button type="button" role="switch" aria-checked={night} onClick={toggleNight}
            className={`flex h-[42px] items-center gap-2.5 rounded-xl border px-3 text-sm ${night ? 'border-kola text-white' : `border-white/16 ${look.text}`}`}>
            <Icon name="moon" size={18} />Night Shift<span className="ml-auto text-xs">{night ? 'On' : 'Off'}</span>
          </button>
          <div className="flex items-center gap-2.5 px-2.5">
            <Avatar ini={staff?.ini ?? 'AO'} kind={AVATAR_KIND[role]} size={36} />
            <span className="flex flex-1 flex-col"><span className="text-sm font-semibold">{staff?.name}</span><span className={`text-[13px] ${look.sub}`}>{staff?.unit} · on duty</span></span>
            <button type="button" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You need your staff ID and PIN to sign in again.', yes: 'Sign out' })) { staffSession.signOut(); navigate('/sign-in') } }} aria-label="Sign out" title="Sign out" className={`rounded-lg p-1.5 ${look.sub} hover:bg-white/10`}>
              <Icon name="lock" size={18} />
            </button>
          </div>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col gap-5 p-5 lg:p-8">
        <IncomingCall />
        {role === 'Doctor' && (menu?.critical ?? []).map((c) => (
          <p key={c.resultId} role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-alarm px-4 py-3 text-[15px] text-white">
            <span className="font-bold">! Critical result</span>
            <span className="flex-1">{c.test} for {c.patient} · <span className="font-mono">{c.reference}</span></span>
            <Link to={`/results?open=${c.resultId}`} className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-alarm">Open it</Link>
          </p>
        ))}
        <Outlet />
      </main>
    </div>
  )
}

export default Shell

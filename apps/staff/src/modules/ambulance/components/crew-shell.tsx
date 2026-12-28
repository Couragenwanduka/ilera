import { Logo, useConfirm } from '@ilera/ui'
import { NavLink, Outlet, useNavigate } from 'react-router'
import Icon from '@/components/icons'
import { isLive } from '@/lib/config'
import { staffSession, useStaff } from '@/lib/session'
import { IncomingCall } from '@/modules/calls'

// The crew use a phone in the van: one dark column, big targets, no side menu.
// No idle lock here: the phone sits untouched for minutes while the van drives.
const CrewShell = () => {
  const confirm = useConfirm()
  const staff = useStaff()
  const navigate = useNavigate()
  return (
    <div data-role="Crew" className="flex min-h-full justify-center bg-[#070C15]">
      <div className="flex min-h-screen w-full max-w-[440px] flex-col bg-[#0E1624] text-white">
        <header className="flex items-center gap-2.5 px-4 pt-4">
          <Logo />
          <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-[#C8D2E2]">Crew</span>
          <span className="ml-auto text-[13px] text-[#C8D2E2]">{staff?.name}</span>
          <button type="button" aria-label="Sign out" title="Sign out" className="rounded-lg p-1.5 text-[#C8D2E2] hover:bg-white/10" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You need your staff ID and PIN to sign in again.', yes: 'Sign out' })) { staffSession.signOut(); navigate('/sign-in') } }}><Icon name="lock" size={18} /></button>
        </header>
        {isLive && <IncomingCall />}
        <main className="flex flex-1 flex-col gap-4 p-4"><Outlet /></main>
        <nav aria-label="Crew" className="sticky bottom-0 grid grid-cols-2 gap-1 border-t border-[#2C3A52] bg-[#0E1624] p-2">
          {(isLive ? [['/crew', 'The job'], ['/crew/scene-risk', 'Scene safety']] : [['/crew', 'AMB-2 job'], ['/crew/scene-risk', 'What if: crowd at night']]).map(([to, l]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `flex h-11 items-center justify-center rounded-xl text-sm font-semibold ${isActive ? 'bg-white text-[#0E1624]' : 'text-[#C8D2E2]'}`}>{l}</NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

export default CrewShell

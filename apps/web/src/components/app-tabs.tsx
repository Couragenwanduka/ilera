import { NavLink } from 'react-router'

// Bottom tabs on the four main screens. Detail screens use a back button instead.
const TABS = [
  { to: '/', label: 'Home', icon: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { to: '/book', label: 'Book', icon: 'M12 5v14M5 12h14' },
  { to: '/visits', label: 'Visits', icon: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4' },
  { to: '/me', label: 'Me', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
]

const AppTabs = () => (
  <nav aria-label="Main" className="sticky bottom-0 z-10 grid grid-cols-4 border-t border-mist bg-white/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] backdrop-blur">
    {TABS.map((t) => (
      <NavLink key={t.to} to={t.to} end={t.to === '/'}
        className={({ isActive }) => `flex flex-col items-center gap-1 rounded-xl py-1 text-xs font-semibold no-underline ${isActive ? 'text-indigo' : 'text-muted'}`}>
        {({ isActive }) => (
          <>
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'bg-mist' : ''}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
            </span>
            {t.label}
          </>
        )}
      </NavLink>
    ))}
  </nav>
)

export default AppTabs

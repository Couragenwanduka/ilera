import { Link } from 'react-router'

export const Tile = ({ to, label, badge, icon }: { to: string; label: string; badge?: string; icon: string }) => (
  <Link to={to} className="relative flex min-h-[104px] flex-col justify-between rounded-3xl bg-white p-4 text-ink no-underline">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mist text-indigo">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
    </span>
    <span className="text-[15px] font-semibold">{label}</span>
    {badge && <span className="absolute top-4 right-4 rounded-full bg-kola px-2 py-0.5 text-xs font-semibold text-white">{badge}</span>}
  </Link>
)


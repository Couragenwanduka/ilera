import type { ReactNode } from 'react'
import { Link } from 'react-router'
import AppTabs from './app-tabs'

// Phone-first page. On a wide screen it stays phone width, centred.
type Props = { title?: string; back?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; tabs?: boolean }

const Screen = ({ title, back, right, children, footer, tabs = false }: Props) => (
  <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col bg-paper">
    {(title || back) && (
      <header className="flex items-center gap-3 px-5 pt-5 pb-2">
        {back && (
          <Link to={back} aria-label="Back" className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-white text-ink">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </Link>
        )}
        {title && <h1 className="m-0 flex-1 font-display text-[22px] font-bold tracking-tight">{title}</h1>}
        {right}
      </header>
    )}
    <main className="flex flex-1 flex-col gap-4 px-5 pt-2 pb-6">{children}</main>
    {footer && <div className="sticky bottom-0 bg-paper/95 px-5 pt-3 pb-5 backdrop-blur">{footer}</div>}
    {tabs && <AppTabs />}
  </div>
)

export default Screen

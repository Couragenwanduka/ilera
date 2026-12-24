import type { ReactNode } from 'react'

// A whole screen with nothing in it yet: a picture, what will show here, and one next step.
type Props = { art: ReactNode; title: string; body: string; children?: ReactNode; tone?: 'mist' | 'peach' }

const EmptyState = ({ art, title, body, children, tone = 'mist' }: Props) => (
  <section className="mt-6 flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-10 text-center">
    <span aria-hidden="true" className={`flex h-24 w-24 items-center justify-center rounded-full ${tone === 'peach' ? 'bg-peach text-amber-ink' : 'bg-mist text-indigo'}`}>{art}</span>
    <h2 className="m-0 font-display text-2xl font-bold">{title}</h2>
    <p className="m-0 max-w-[30ch] text-sm text-muted">{body}</p>
    {children && <div className="mt-2 flex w-full flex-col items-center gap-3">{children}</div>}
  </section>
)

export default EmptyState

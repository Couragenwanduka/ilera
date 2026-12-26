import type { ReactNode } from 'react'

// A white card, the basic block on every patient screen.
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`flex flex-col gap-2 rounded-3xl bg-white p-5 ${className}`}>{children}</section>
)

export const Label = ({ children }: { children: ReactNode }) => (
  <h2 className="m-0 px-1 text-[13px] font-semibold text-muted">{children}</h2>
)

/** The green "what's safe" line. */
export const SafeNote = ({ children }: { children: ReactNode }) => (
  <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">{children}</p>
)

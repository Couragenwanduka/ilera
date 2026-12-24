import { useEffect, useState, type ReactNode } from 'react'

// Show nothing for the first 0.4 s so fast loads do not flash a spinner.
export const Loading = ({ label = 'Loading' }: { label?: string }) => {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 400)
    return () => clearTimeout(t)
  }, [])
  if (!show) return null
  return (
    <div role="status" className="flex flex-col gap-3 py-2">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white" />)}
    </div>
  )
}

type ErrorProps = { title: string; body?: string; safe?: string; action?: ReactNode }

export const ErrorCard = ({ title, body, safe, action }: ErrorProps) => (
  <div role="alert" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
    <span className="flex items-center gap-2 text-[13px] font-semibold text-alarm">
      <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-alarm-soft text-[12px]">!</span>
      Something went wrong
    </span>
    <p className="m-0 font-display text-xl font-bold leading-tight">{title}</p>
    {body && <p className="m-0 text-sm leading-relaxed text-muted">{body}</p>}
    {safe && <p className="m-0 rounded-xl bg-safe px-3 py-2 text-sm font-semibold text-safe-ink">{safe}</p>}
    {action}
  </div>
)

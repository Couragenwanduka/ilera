import type { ReactNode } from 'react'
import type { Tone } from '../lib/demo/data'

// Small building blocks for staff screens. Plain components, no domain logic.

export const PageHead = ({ kicker, title, right }: { kicker?: ReactNode; title: ReactNode; right?: ReactNode }) => (
  <header className="flex flex-wrap items-end justify-between gap-3">
    <div className="flex flex-col gap-1">
      {kicker && <p className="sub text-sm">{kicker}</p>}
      <h1 className="font-display text-[30px] leading-tight font-bold">{title}</h1>
    </div>
    {right && <div className="flex flex-wrap gap-2">{right}</div>}
  </header>
)

export const Panel = ({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) => (
  <section aria-label={label} className={`panel flex min-w-0 flex-col gap-3 p-5 ${className}`}>{children}</section>
)

export const Title = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="flex items-center justify-between gap-2">
    <h2 className="text-[15px] font-semibold">{children}</h2>
    {right}
  </div>
)

const TONES: Record<Tone, string> = {
  alarm: 'bg-[#FBE4E2] text-alarm',
  kola: 'bg-[#FCE9DC] text-[#8A3F0E]',
  safe: 'bg-safe text-[#1E6B43]',
  muted: 'bg-mist text-muted',
  indigo: 'bg-[#E4E8F8] text-indigo',
}
export const Pill = ({ tone = 'muted', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>
)

const AVATAR = { doctor: 'bg-[#E4E8F8] text-indigo', nurse: 'bg-teal-soft text-teal', pharmacy: 'bg-plum-soft text-plum', patient: 'bg-[#FCE9DC] text-[#A33B12]' }
export const Avatar = ({ ini, kind = 'patient', size = 40 }: { ini: string; kind?: keyof typeof AVATAR; size?: number }) => (
  <span aria-hidden="true" style={{ width: size, height: size, fontSize: size / 3 }} className={`flex flex-none items-center justify-center rounded-full font-bold ${AVATAR[kind]}`}>{ini}</span>
)

/** A switch with its label; the whole row is the control. */
export const Switch = ({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 text-left">
    <span className="flex flex-1 flex-col"><span className="text-[15px] font-semibold">{label}</span>{hint && <span className="sub text-[13px]">{hint}</span>}</span>
    <span className={`relative h-[26px] w-11 flex-none rounded-full transition-colors ${on ? 'bg-accent' : 'bg-[#C9CEE3]'}`}>
      <span className={`absolute top-[3px] h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[21px]' : 'left-[3px]'}`} />
    </span>
  </button>
)

/** A row of single-choice pills. */
export const Choice = <T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: ReactNode; disabled?: boolean }>; onChange: (v: T) => void; label: string }) => (
  <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
    {options.map((o) => (
      <button key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}
        className={`h-10 rounded-xl px-3.5 text-sm font-medium ${value === o.value ? 'bg-accent text-white' : 'border border-line bg-white text-ink disabled:opacity-40'}`}>
        {o.label}
      </button>
    ))}
  </div>
)

/** A card you pick from a list (ward, urgency, next step). */
export const Option = ({ on, onClick, title, sub, disabled, right }: { on: boolean; onClick: () => void; title: ReactNode; sub?: ReactNode; disabled?: boolean; right?: ReactNode }) => (
  <button type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onClick}
    className={`flex items-center gap-3 rounded-2xl border-[1.5px] p-3.5 text-left ${on ? 'border-accent bg-accent-soft' : 'border-line bg-white'} disabled:opacity-45`}>
    <span className={`h-[18px] w-[18px] flex-none rounded-full border-2 ${on ? 'border-[6px] border-accent' : 'border-[#B9BED6]'}`} />
    <span className="flex flex-1 flex-col"><span className="text-[15px] font-semibold text-ink">{title}</span>{sub && <span className="text-[13px] text-muted">{sub}</span>}</span>
    {right}
  </button>
)

/** A tick box row. */
export const Check = ({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode }) => (
  <button type="button" role="checkbox" aria-checked={on} onClick={() => onChange(!on)} className="flex items-start gap-3 text-left">
    <span aria-hidden="true" className={`mt-0.5 flex h-[22px] w-[22px] flex-none items-center justify-center rounded-md border-2 text-[13px] font-bold ${on ? 'border-accent bg-accent text-white' : 'border-[#B9BED6] bg-white'}`}>{on ? '✓' : ''}</span>
    <span className="flex flex-col"><span className="text-[15px] font-medium">{label}</span>{sub && <span className="sub text-[13px]">{sub}</span>}</span>
  </button>
)

/** Labelled grey note, for reassurance or what happens next. */
export const Note = ({ tone = 'muted', children }: { tone?: 'muted' | 'safe' | 'kola' | 'alarm'; children: ReactNode }) => {
  const cls = { muted: 'bg-mist/70 text-ink', safe: 'bg-safe text-[#1E4D33]', kola: 'bg-[#FCE9DC] text-[#6B300A]', alarm: 'bg-[#FBE4E2] text-[#7A1A14]' }[tone]
  return <p className={`rounded-xl px-3.5 py-2.5 text-sm ${cls}`}>{children}</p>
}

/** "AI DRAFT" style label: the doctor always decides. */
export const AiTag = ({ children = 'AI' }: { children?: ReactNode }) => (
  <span className="rounded-md bg-[#EDE7FB] px-1.5 py-0.5 font-mono text-[11px] font-medium tracking-wide text-[#4B2A9A]">{children}</span>
)

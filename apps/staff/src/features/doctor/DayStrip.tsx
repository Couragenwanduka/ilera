import { Link } from 'react-router'
import { DAY, type Slot } from '../../lib/demo/data'

const START = 8
const END = 17
const STYLE: Record<Slot['state'], string> = {
  done: 'bg-[#E1E4EF] text-muted',
  now: 'bg-indigo text-white ring-2 ring-kola',
  next: 'border-[1.5px] border-indigo/40 bg-white text-ink',
  online: 'border-[1.5px] border-dashed border-indigo bg-[#EEF0FB] text-indigo',
  look: 'bg-[#FCE9DC] text-[#8A3F0E]',
  break: 'bg-transparent text-muted',
  ward: 'bg-teal-soft text-teal',
}
const LEGEND: Array<[Slot['state'], string]> = [['done', 'Done'], ['now', 'Now'], ['next', 'Coming up'], ['online', 'Online'], ['look', 'Needs a look']]

// The doctor's day on one line, 08:00 to 17:00, with a "now" marker.
const DayStrip = ({ nowHour }: { nowHour: number }) => {
  const pos = (h: number) => `${((h - START) / (END - START)) * 100}%`
  return (
    <section aria-label="Your day" className="panel flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="mr-auto text-[15px] font-semibold">Your day</h2>
        {LEGEND.map(([k, label]) => (
          <span key={k} className="sub flex items-center gap-1.5 text-xs"><span className={`h-2.5 w-4 rounded ${STYLE[k]}`} />{label}</span>
        ))}
      </div>
      <div className="-mx-1 overflow-x-auto px-3 pb-1">
        <div className="relative min-w-[960px]">
          <ol className="relative h-12">
            {DAY.map((s) => {
              const body = <span className="truncate">{s.name}</span>
              const cls = `absolute top-0 flex h-12 items-center rounded-lg px-2 text-xs font-semibold ${STYLE[s.state]}`
              const style = { left: pos(s.h), width: `calc(${((s.len) / (END - START)) * 100}% - 3px)` }
              return (
                <li key={s.name} className="contents">
                  {s.id ? <Link to={`/patients/${s.id}`} className={`${cls} hover:brightness-95`} style={style} title={s.name}>{body}</Link>
                    : <span className={cls} style={style} title={s.name}>{body}</span>}
                </li>
              )
            })}
          </ol>
          <span aria-hidden="true" className="absolute -top-1 -bottom-6 w-0.5 rounded bg-kola" style={{ left: pos(nowHour) }} />
          <div aria-hidden="true" className="sub relative mt-2 h-4 font-mono text-[11px]">
            {Array.from({ length: END - START + 1 }, (_, i) => <span key={i} className="absolute -translate-x-1/2" style={{ left: pos(START + i) }}>{String(START + i).padStart(2, '0')}</span>)}
          </div>
        </div>
      </div>
    </section>
  )
}

export default DayStrip

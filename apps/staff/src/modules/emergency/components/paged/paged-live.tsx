import { ErrorCard, Loading } from '@ilera/ui'
import { Link } from 'react-router'
import { lagosTime } from '@/lib/format'
import { useStaff } from '@/lib/session'
import { useMyPages } from '../../hooks/use-er'
import PageAnswer from '../page-answer'

const STEP: Record<string, string> = { DONE: 'done', WAITING: 'next', SKIPPED: 'skip', NO_ONE_FREE: 'now' }

// The doctor's latest page, at phone size, with each step and whether it happened.
const PagedLive = () => {
  const staff = useStaff()
  const pages = useMyPages()
  if (pages.isPending) return <Loading label="Loading your pages" />
  if (pages.isError) return <ErrorCard title="We could not load your pages." body={pages.error.message} />
  const p = pages.data.find((x) => !x.closedAt) ?? pages.data[0]

  return (
    <div className="flex flex-col items-center gap-4">
      <Link to="/emergency" className="self-start text-sm font-semibold text-indigo">← Emergency</Link>
      <div className="flex w-[360px] max-w-full flex-col gap-4 rounded-[36px] border-8 border-ink bg-ink p-1">
        <div className={`flex min-h-[600px] flex-col gap-4 rounded-[28px] p-5 text-white ${!p || p.answer === 'CANT' || p.closedAt ? 'bg-[#3A3D57]' : 'bg-alarm'}`}>
          <p className="flex justify-between text-sm opacity-80"><span>Emergency</span><span>{staff?.short}</span></p>
          {p ? (
            <>
              <p className="font-mono text-xs font-medium tracking-wider" aria-live="polite">PAGED {lagosTime(p.pagedAt)}{p.answer === 'COMING' ? ' · YOU ARE GOING' : p.answer === 'CANT' ? ' · PASSED ON' : ''}</p>
              <p className="font-display text-4xl leading-tight font-bold">{p.place}, now</p>
              <p className="text-[15px]">{p.summary}</p>
              {p.pagedBy && <p className="text-sm opacity-80">From {p.pagedBy}</p>}
              <ol className="flex flex-col gap-2.5 rounded-2xl bg-black/15 p-3.5">
                {p.steps.map((s) => {
                  const st = STEP[s.state] ?? 'next'
                  return (
                    <li key={s.key} className={`flex items-center gap-2.5 text-sm ${st === 'skip' ? 'line-through opacity-50' : st === 'now' ? 'font-semibold' : ''}`}>
                      <span aria-hidden="true" className={`flex h-5 w-5 flex-none items-center justify-center rounded-full text-xs ${st === 'done' ? 'bg-white text-alarm' : 'border border-white/60'}`}>{st === 'done' ? '✓' : ''}</span>
                      <span className="flex-1">{s.label}{s.wards.length ? ` (${s.wards.join(', ')})` : ''}{s.state === 'NO_ONE_FREE' ? ' · nobody free' : ''}</span>
                      <span className="font-mono text-xs opacity-75">{Math.floor(s.afterSeconds / 60)}:{String(s.afterSeconds % 60).padStart(2, '0')}</span>
                    </li>
                  )
                })}
              </ol>
              {p.speakerWords && <p className="text-[13px] opacity-80">Speakers say only: “{p.speakerWords}”</p>}
              <div className="mt-auto"><PageAnswer p={p} tone="phone" /></div>
            </>
          ) : <p className="font-display text-2xl font-bold">No pages.</p>}
        </div>
      </div>
    </div>
  )
}

export default PagedLive

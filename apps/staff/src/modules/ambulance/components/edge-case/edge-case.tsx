import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import NotFound from '@/components/not-found'
import { EDGES } from './edge-cases'

const EdgePage = () => {
  const { kind } = useParams()
  const e = kind ? EDGES[kind] : undefined
  const [done, setDone] = useState<Record<number, boolean>>({})
  if (!e) return <NotFound />
  const n = e.steps.filter((_, i) => done[i]).length

  return (
    <>
      <nav className="text-sm"><Link to="/nurse/ambulance" className="font-semibold text-accent">← Control room</Link></nav>
      <PageHead kicker={e.kicker} title={<span className="flex flex-wrap items-center gap-3">{e.title}<span className={`rounded px-2 py-0.5 font-mono text-sm ${e.tag === 'RED' ? 'bg-alarm text-white' : 'bg-[#EDE7FB] text-[#4B2A9A]'}`}>{e.tag}</span></span>} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="What we know">{e.body(done)}</Panel>
        <Panel label="What to do" className="self-start">
          <Title right={<span className="sub text-sm" role="status">{n === e.steps.length ? 'All done' : `${n} of ${e.steps.length} done`}</span>}>What to do</Title>
          <ol className="flex flex-col gap-2.5">
            {e.steps.map(([h, t, at], i) => (
              <li key={h} className="flex items-start gap-3 rounded-2xl bg-desk p-3.5">
                <span aria-hidden="true" className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm font-semibold ${done[i] ? 'bg-safe text-[#1E6B43]' : 'bg-accent text-white'}`}>{done[i] ? '✓' : i + 1}</span>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{h}</span><span className="sub text-[13px]">{t}</span>{done[i] && <span className="font-mono text-xs text-[#1E6B43]">{at}</span>}</span>
                <button type="button" className="text-sm font-semibold text-accent" onClick={() => setDone({ ...done, [i]: !done[i] })} aria-label={`${done[i] ? 'Undo' : 'Done'}: ${h}`}>{done[i] ? 'Undo' : 'Done'}</button>
              </li>
            ))}
          </ol>
          <Note tone="safe">{e.rule}</Note>
        </Panel>
      </div>
    </>
  )
}

export default EdgePage

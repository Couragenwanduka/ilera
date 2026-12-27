import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { PageHead, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { useErBoard, useMyPages } from '../../hooks/use-er'
import { COLOUR } from '../../lib/colour'
import CasePanel from '../case-panel/case-panel'
import PageAnswer from '../page-answer'

// The doctor's emergency screen: pages waiting for an answer, then the case itself.
const DoctorEmergencyLive = () => {
  const pages = useMyPages()
  const board = useErBoard()
  const [picked, setPicked] = useState<string | null>(null)
  if (pages.isPending || board.isPending) return <Loading label="Loading emergencies" />
  if (pages.isError) return <ErrorCard title="We could not load your pages." body={pages.error.message} />
  if (board.isError) return <ErrorCard title="We could not load the emergency board." body={board.error.message} />
  const open = pages.data.filter((p) => !p.closedAt)
  const top = open[0]
  const cases = [...board.data.bays.flatMap((b) => (b.occupant ? [b.occupant] : [])), ...board.data.waiting]
  const caseId = picked ?? top?.caseId ?? cases[0]?.id ?? null

  return (
    <>
      <PageHead kicker="Pages to you, and who is in emergency now" title="Emergency"
        right={<Link to="/emergency/paged" className={`${btn.small} h-10`}>The alert on your phone</Link>} />
      {top ? (
        <section aria-label="Page" aria-live="polite" className={`flex flex-col gap-3 rounded-3xl p-5 ${top.answer ? 'bg-mist text-ink' : 'page-pulse bg-alarm text-white'}`}>
          <p className="font-mono text-xs font-medium tracking-wider">PAGE · {lagosTime(top.pagedAt)}{top.answer ? ` · ${top.answer === 'COMING' ? 'YOU ARE ON IT' : 'PASSED ON'}` : ' · ANSWER NOW'}</p>
          <p className="font-display text-2xl font-bold">{top.place}</p>
          <p className="max-w-2xl text-[15px]">{top.summary}{top.pagedBy ? ` · paged by ${top.pagedBy}` : ''}</p>
          <div className={top.answer ? '' : 'text-white'}><PageAnswer p={top} /></div>
        </section>
      ) : <Panel label="No pages"><p className="text-[15px]">No pages for you right now.</p></Panel>}

      <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
        <Panel label="In emergency now" className="self-start">
          <Title>In emergency now</Title>
          {cases.length ? (
            <ul className="flex flex-col gap-2">
              {cases.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-pressed={c.id === caseId} onClick={() => setPicked(c.id)}
                    className={`flex w-full flex-col rounded-xl p-3 text-left ${COLOUR[c.colour].card} ${c.id === caseId ? 'outline-3 outline-offset-2 outline-ink' : ''}`}>
                    <span className="font-mono text-[10px]">{c.bay ?? 'WAITING'} · {c.colour}</span>
                    <span className="font-semibold">{c.who}</span>
                    <span className="text-[13px] opacity-85">{c.complaint} · {c.minutesIn} min</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="sub text-sm">Nobody is in emergency.</p>}
        </Panel>
        {caseId ? <CasePanel key={caseId} id={caseId} role="DOCTOR" bays={board.data.bays} /> : <span />}
      </div>
    </>
  )
}

export default DoctorEmergencyLive

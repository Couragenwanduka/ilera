import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { PageHead, Panel, Pill } from '@/components/ui'
import { lagosTime } from '@/lib/format'
import { useTheatreDay } from '../../hooks/use-theatre'
import ConsentCard from '../consent-card/consent-card'
import SurgeryChecks from '../surgery-checks'

// The nurse gets each patient on today's list ready: the six checks and the consent.
const TheatrePrepLive = () => {
  const day = useTheatreDay()
  const [picked, setPicked] = useState<string | null>(null)
  if (day.isPending) return <Loading label="Loading the theatre list" />
  if (day.isError) return <ErrorCard title="We could not load the theatre list." body={day.error.message} />
  const list = day.data.surgeries.filter((s) => s.status === 'BOOKED')
  const s = list.find((x) => x.id === picked) ?? list[0]

  return (
    <>
      <PageHead kicker="Today's list, before theatre" title="Theatre prep" />
      {!s ? <p className="sub">Nobody is waiting for theatre today.</p> : (
        <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
          <Panel label="Waiting for theatre" className="self-start">
            <ul className="flex flex-col gap-2">
              {list.map((x) => {
                const left = x.checks.filter((c) => !c.done).length
                return (
                  <li key={x.id}>
                    <button type="button" aria-pressed={x.id === s.id} onClick={() => setPicked(x.id)}
                      className={`flex w-full flex-col rounded-xl p-3 text-left ${x.id === s.id ? 'bg-indigo text-white' : 'bg-desk'}`}>
                      <span className="font-semibold">{x.patient.name}</span>
                      <span className="text-[13px] opacity-80">{lagosTime(x.startsAt)} · {x.theatre} · {left ? `${6 - left} of 6` : 'checks done'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <div className="flex flex-col gap-5">
            <Panel label={s.procedure}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-xl font-bold">{s.patient.name}, before surgery</p>
                  <p className="sub text-sm">{s.procedure} · {s.theatre} at {lagosTime(s.startsAt)} · {s.surgeon}</p>
                </div>
                {s.urgency === 'TODAY' && <Pill tone="alarm">Emergency</Pill>}
              </div>
              {s.patient.allergies.length > 0 && <div className="flex flex-wrap gap-1.5">{s.patient.allergies.map((a) => <Pill key={a} tone="alarm">! Allergic to {a}</Pill>)}</div>}
              <SurgeryChecks s={s} />
              <p className="sub text-[13px]">Theatre will not start until all 6 checks are done.</p>
            </Panel>
            <ConsentCard key={s.id} surgeryId={s.id} role="NURSE" />
          </div>
        </div>
      )}
    </>
  )
}

export default TheatrePrepLive

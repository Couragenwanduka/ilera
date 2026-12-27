import { ErrorCard, Loading } from '@ilera/ui'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import { useSafety } from '../../hooks/use-pharmacy'

// Prescriptions the checks held back today, and what the doctor wrote instead. Patients only see a medicine after it passes.
const SafetyLive = () => {
  const s = useSafety()
  if (s.isPending) return <Loading label="Loading safety checks" />
  if (s.isError) return <ErrorCard title="We could not load the safety checks." body={s.error.message} />
  const d = s.data
  const waiting = d.holds.filter((h) => !h.nextReference).length
  const stats: Array<[number, string]> = [[d.prescribedToday, 'prescribed today'], [d.heldToday, 'held back today'], [waiting, 'waiting for a doctor']]
  return (
    <>
      <PageHead kicker="Every prescription is checked before it's prepared" title="Safety checks" />
      <dl className="grid grid-cols-3 gap-3">
        {stats.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i === 2 && n > 0 ? 'text-[#8A3F0E]' : ''}`}>{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      <Panel label="Held back">
        <Title right={<span className="sub text-xs">Last 7 days</span>}>Held back</Title>
        {d.holds.length ? (
          <ul className="flex flex-col gap-2">
            {d.holds.map((h) => (
              <li key={h.id} className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{h.patient} <span className="sub font-mono text-xs font-normal">{h.hospitalNumber}</span></span>
                  {h.nextReference ? <Pill tone="safe">Changed · {h.nextReference}</Pill> : <Pill tone="kola">Waiting for {h.doctor}</Pill>}
                </span>
                <span className="text-sm"><s className="decoration-2">{h.medicine}</s> <span className="font-semibold text-alarm">· {h.reason}</span></span>
                <span className="sub text-[13px]">Held {lagosDay(h.heldAt)} {lagosTime(h.heldAt)}{h.nextAt ? ` · new prescription ${lagosTime(h.nextAt)}` : ''}</span>
                {!h.nextReference && <Link to="/pharmacy/messages" className={`${btn.small} self-start`}>Message {h.doctor}</Link>}
              </li>
            ))}
          </ul>
        ) : <p className="sub text-sm">Nothing held back. Every prescription passed.</p>}
      </Panel>
      <Note>{d.basis}</Note>
    </>
  )
}

export default SafetyLive

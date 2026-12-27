import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { Avatar, Panel, Pill, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { Link } from 'react-router'
import { PrescribeCard } from '@/modules/pharmacy'
import { useNight } from '@/lib/night'
import { dayLabel } from '@/lib/time'
import { useStaff } from '@/lib/session'
import { AllergyPills, News2Card, News2Pill, type Reading, StatusPill, useDoctorDay, useFinishVisit, useStartVisit } from '@/modules/visits'
import { initials, lagosTime } from '@/lib/format'
import { useResultsToReview } from '@/modules/lab'
import { patientLine } from '@/modules/records'
import { useMyAdmissions } from '@/modules/ward'

type Tile = { label: string; value: string; unit?: string; note: string; warn: boolean }

/** The four readings a doctor looks at first, with the same plain flags the nurse saw. */
const tiles = (r: Reading): Tile[] => {
  const out: Tile[] = []
  if (r.systolic && r.diastolic) {
    const high = r.systolic >= 140 || r.diastolic >= 90
    out.push({ label: 'BP', value: `${r.systolic}/${r.diastolic}`, note: high ? '↑ high' : r.systolic < 90 ? '↓ low' : 'normal', warn: high || r.systolic < 90 })
  }
  if (r.pulse != null) out.push({ label: 'Pulse', value: String(r.pulse), note: r.pulse > 100 ? '↑ fast' : r.pulse < 50 ? '↓ slow' : 'steady', warn: r.pulse > 100 || r.pulse < 50 })
  if (r.temperature != null) out.push({ label: 'Temp', value: String(r.temperature), unit: '°C', note: r.temperature >= 37.8 ? '↑ fever' : 'normal', warn: r.temperature >= 37.8 })
  if (r.spo2 != null) out.push({ label: 'Oxygen', value: `${r.spo2}%`, note: r.spo2 < 94 ? '↓ low' : 'normal', warn: r.spo2 < 94 })
  return out
}

// The doctor's day on real data: who is with you, who is next, and calling them in.
const TodayLive = () => {
  const confirm = useConfirm()
  const night = useNight()
  const staff = useStaff()
  const day = useDoctorDay()
  const start = useStartVisit()
  const finish = useFinishVisit()
  const review = useResultsToReview()
  const stays = useMyAdmissions()
  const now = day.data?.withYou

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="sub text-sm">{dayLabel()}</p>
        <h1 className="font-display text-[30px] font-bold">{night ? 'Good evening' : 'Good morning'}, {staff?.short ?? 'Doctor'}.</h1>
      </header>

      {day.isPending && <Loading label="Loading your day" />}
      {day.isError && <ErrorCard title="We could not load your day." body={day.error.message}
        action={<button type="button" className={btn.secondary} onClick={() => { void day.refetch() }}>Try again</button>} />}
      {(start.isError || finish.isError) && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{(start.error ?? finish.error)?.message}</p>}

      {day.data && (
        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Panel label="With you now">
            {now ? (
              <>
                <p className="sub text-sm">With you now{now.seenAt ? <> · since <span className="font-mono">{lagosTime(now.seenAt)}</span></> : null}</p>
                <div className="flex flex-wrap items-center gap-4">
                  <Avatar ini={initials(now.patient.name)} size={56} />
                  <div className="flex flex-1 flex-col gap-1">
                    <p className="font-display text-2xl font-bold">{now.patient.name}</p>
                    <p className="sub text-sm">{patientLine(now.patient)} · <span className="font-mono">{now.patient.hospitalNumber}</span></p>
                  </div>
                  {now.patient.allergies.length ? <AllergyPills allergies={now.patient.allergies} /> : <Pill tone="safe">No allergies on record</Pill>}
                </div>
                {now.reason && <div className="flex flex-col gap-0.5"><p className="sub text-xs font-semibold">Reason</p><p className="text-[15px]">{now.reason}</p></div>}
                {now.vitals ? (
                  <>
                    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {tiles(now.vitals).map((v) => (
                        <div key={v.label} className={`rounded-2xl p-3.5 ${v.warn ? 'bg-[#FCE9DC]' : 'bg-desk'}`}>
                          <dt className="sub text-xs font-semibold">{v.label}</dt>
                          <dd className="font-mono text-2xl font-medium">{v.value}<span className="text-sm">{v.unit}</span></dd>
                          <dd className={`text-xs ${v.warn ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{v.note}</dd>
                        </div>
                      ))}
                    </dl>
                    <News2Card reading={now.vitals} />
                    {now.vitals.note && <p className="rounded-xl bg-desk px-3.5 py-2.5 text-[15px]">“{now.vitals.note}”</p>}
                    <p className="sub text-[13px]">Vitals{now.vitals.recordedBy ? ` by ${now.vitals.recordedBy}` : ''} at {lagosTime(now.vitals.recordedAt)}{now.vitals.sent ? '' : ' · draft, not sent yet'}</p>
                  </>
                ) : <p className="sub text-sm">No vitals yet for this visit.</p>}
                <PrescribeCard visitId={now.id} patient={now.patient} />
                <div className="flex flex-wrap gap-2">
                  <Link to={`/patients/${now.patient.id}/note`} className={btn.small}>Write the visit note</Link>
                  <Link to={`/admit?for=${now.patient.id}&visit=${now.id}`} className={btn.small}>Admit to a ward</Link>
                  <Link to={`/theatre/book?for=${now.patient.id}`} className={btn.small}>Book a surgery</Link>
                </div>
                <button type="button" className={btn.primary} disabled={finish.isPending}
                  onClick={async () => { if (await confirm({ title: `Finish the visit with ${now.patient.name}?`, body: 'They leave your list. The booking is marked as seen.', yes: 'Finish visit' })) finish.mutate(now.id) }}>
                  {finish.isPending ? 'Finishing…' : 'Finish visit'}
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-2 py-6 text-center">
                <p className="font-display text-xl font-bold">Nobody is with you.</p>
                <p className="sub text-sm">{day.data.upNext.some((u) => u.visitId) ? 'Call in the next patient who is here.' : 'Patients show here once they check in at the front desk.'}</p>
              </div>
            )}
          </Panel>

          <div className="flex flex-col gap-5">
            <Panel label="Up next">
              <Title right={<span className="flex items-center gap-3"><Link to="/on-the-way" className="text-sm font-semibold text-indigo">Who is on the way ›</Link><span className="sub text-sm">{day.data.visitsLeft} left today</span></span>}>Up next</Title>
              {day.data.upNext.length === 0 ? <p className="sub py-2 text-sm">No more visits today.</p> : (
                <ul className="flex flex-col">
                  {day.data.upNext.map((u) => (
                    <li key={u.visitId ?? u.appointmentId} className="flex flex-wrap items-center gap-3 border-b border-rule py-2.5 last:border-0">
                      <span className="w-16 font-mono text-sm whitespace-nowrap">{u.time ?? 'Walk-in'}</span>
                      <span className="flex flex-1 flex-col"><span className="text-[15px] font-semibold">{u.patient.name}</span>{u.reason && <span className="sub text-[13px]">{u.reason}</span>}</span>
                      <AllergyPills allergies={u.patient.allergies} />
                      <News2Pill news2={u.news2} />
                      <StatusPill status={u.status} priority={u.priority} arrivedAt={u.arrivedAt} />
                      {u.visitId && (
                        <button type="button" className="text-sm font-semibold text-indigo disabled:opacity-40" disabled={!!now || start.isPending}
                          title={now ? 'Finish the patient with you first' : undefined}
                          onClick={async () => { if (await confirm({ title: `Call ${u.patient.name} in?`, body: 'The front desk sees they are with you.', yes: 'Call in' })) start.mutate(u.visitId!) }}>
                          Call in ›
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <div className="grid grid-cols-2 gap-3">
              <Link to="/results" className="panel flex flex-col p-4 hover:ring-2 hover:ring-indigo/30"><span className={`font-display text-3xl font-bold ${review.data?.some((r) => r.worstFlag === 'CRITICAL') ? 'text-alarm' : 'text-kola'}`}>{review.data?.length ?? '–'}</span><span className="sub text-sm">Results to review</span></Link>
              <Link to="/orders" className="panel flex flex-col p-4 hover:ring-2 hover:ring-indigo/30"><span className="font-display text-3xl font-bold">{day.data.visitsLeft}</span><span className="sub text-sm">Visits left today</span></Link>
            </div>
            <Panel label="On the ward">
              <Title right={<Link to="/discharge" className="text-sm font-semibold text-indigo">Send someone home ›</Link>}>On the ward</Title>
              {stays.data?.length === 0 && <p className="sub text-sm">None of your patients are on a ward.</p>}
              <ul className="flex flex-col">
                {stays.data?.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 border-b border-rule py-2.5 last:border-0">
                    <span className="flex flex-1 flex-col"><span className="text-[15px] font-semibold">{a.patient.name}</span><span className="sub text-[13px]">{a.status === 'ADMITTED' ? `${a.ward}, ${a.bed} · day ${a.day}` : `Waiting for a bed on ${a.ward}`}</span></span>
                    {a.status === 'ADMITTED'
                      ? <Link to={`/discharge?admission=${a.id}`} className="text-sm font-semibold text-indigo">Discharge ›</Link>
                      : <Pill tone="kola">Waiting since {lagosTime(a.requestedAt)}</Pill>}
                  </li>
                ))}
              </ul>
            </Panel>
            <p className="sub text-[13px]">Reminders are still a demo screen; they are not shown here yet.</p>
          </div>
        </div>
      )}
    </>
  )
}

export default TodayLive

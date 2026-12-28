import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Choice, Note, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { useStaff } from '@/lib/session'
import { PatientPicker, type PatientSummary } from '@/modules/records'
import { useColleagues, usePrepare, useSignDeath } from '../../hooks/use-death'
import type { DeathView, Prepare, ToldHow } from '../../types'
import Select from '@/components/select'

const lagosNow = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
/** A Lagos wall-clock time today as an ISO instant (Lagos is UTC+1 all year). */
const atLagos = (day: string, hhmm: string) => `${day}T${hhmm}:00+01:00`

const Form = ({ q, prep }: { q: { patientId?: string; erCaseId?: string }; prep: Prepare }) => {
  const confirm = useConfirm()
  const me = useStaff()
  const colleagues = useColleagues()
  const sign = useSignDeath()
  const [day, setDay] = useState(lagosToday)
  const [time, setTime] = useState(lagosNow)
  const [checker, setChecker] = useState('')
  const [cause, setCause] = useState('')
  const [police, setPolice] = useState<'no' | 'yes'>(prep.weaponWound || prep.surgeryInLast24Hours ? 'yes' : 'no')
  const [told, setTold] = useState<{ at: string; how: ToldHow; who: string }>({ at: lagosNow(), how: 'IN_PERSON', who: prep.nextOfKin ? `${prep.nextOfKin.name}${prep.nextOfKin.relationship ? `, ${prep.nextOfKin.relationship}` : ''}` : '' })
  const [burial, setBurial] = useState(false)
  const [done, setDone] = useState<DeathView | null>(null)
  const who = prep.patient?.name ?? prep.description ?? 'Not known yet'
  const ready = !!checker && cause.trim() && told.who.trim()
  const second = colleagues.data?.filter((c) => (c.role === 'NURSE' || c.role === 'DOCTOR') && c.name !== me?.name) ?? []

  if (done) return (
    <Panel label="Signed" className="max-w-xl">
      <h1 className="font-display text-2xl font-bold">Signed · {done.reference}</h1>
      <p>The record of {who} is now read only. {done.needsPolice ? 'Release waits for the police report.' : 'The desk can start the release with the family.'}</p>
      <Link to={`/death-notice/${done.id}`} className={`${btn.secondary} self-start`}>Print the death notice</Link>
      <Link to={`/death-certificate/${done.id}`} className={`${btn.secondary} self-start`}>Write the certificate of cause of death</Link>
    </Panel>
  )

  return (
    <>
      <PageHead kicker={[who, prep.ward && `${prep.ward}${prep.bed ? `, ${prep.bed}` : ''}`].filter(Boolean).join(' · ')} title="Record a death" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Confirm">
            <Title>1 · Confirm</Title>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">Day<input type="date" max={lagosToday()} className={inputCls} value={day} onChange={(e) => setDay(e.target.value)} /></label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Time of death<input type="time" className={`${inputCls} font-mono`} value={time} onChange={(e) => setTime(e.target.value)} /></label>
              <p className="flex flex-col gap-1 text-sm font-semibold">Confirmed by<span className="rounded-xl bg-desk px-3.5 py-2.5 font-normal">{me?.name ?? 'You'}</span></p>
            </div>
            <label className="flex flex-col gap-1 text-sm font-semibold">Checked with a second person
              <Select value={checker} onChange={setChecker} placeholder="A nurse or another doctor" options={second.map((c) => ({ value: c.id, label: c.name }))} />
            </label>
          </Panel>
          <Panel label="Cause">
            <Title right={<span className="sub text-xs">Ìlera never suggests a cause</span>}>2 · Cause, in your words</Title>
            <textarea rows={3} maxLength={500} aria-label="Cause of death" className={inputCls} value={cause} onChange={(e) => setCause(e.target.value)} />
            <p className="text-sm">Does this need the police or coroner? Yes if violence, unknown cause, or within 24 hours of surgery.</p>
            {(prep.weaponWound || prep.surgeryInLast24Hours) && <Note tone="kola">{prep.weaponWound ? 'This case was marked as a weapon wound.' : 'There was surgery in the last 24 hours.'} You decide.</Note>}
            <Choice label="Police or coroner" value={police} onChange={setPolice} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, tell the police' }]} />
          </Panel>
          <Panel label="Tell the family">
            <Title right={<span className="sub text-xs">In person or by call. Never by text.</span>}>3 · Tell the family</Title>
            {prep.nextOfKin && <p className="text-[15px]">Next of kin: {prep.nextOfKin.name}{prep.nextOfKin.relationship ? `, ${prep.nextOfKin.relationship}` : ''}{prep.nextOfKin.phoneEnd ? ` · phone ends ${prep.nextOfKin.phoneEnd}` : ''}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">Told at<input type="time" className={`${inputCls} font-mono`} value={told.at} onChange={(e) => setTold({ ...told, at: e.target.value })} /></label>
              <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">Who was told<input className={inputCls} value={told.who} onChange={(e) => setTold({ ...told, who: e.target.value })} /></label>
            </div>
            <Choice label="How" value={told.how} onChange={(how) => setTold({ ...told, how })} options={[{ value: 'IN_PERSON', label: 'In person' }, { value: 'CALL', label: 'By call' }]} />
            <button type="button" aria-pressed={burial} className={`${burial ? btn.done : btn.secondary} self-start`} onClick={() => setBurial(!burial)}>{burial ? '✓ ' : ''}Family asked for burial today</button>
          </Panel>
        </div>
        <Panel label="When you sign" className="self-start">
          <Title>When you sign</Title>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">{prep.whenSigned.map((w) => <li key={w}>{w}</li>)}</ul>
          {police === 'yes' && <Note tone="kola">Release waits for the police report.</Note>}
          {burial && police === 'no' && <Note tone="safe">The desk sees the release as urgent, for burial today.</Note>}
          {sign.isError && <Note tone="alarm">{sign.error.message}</Note>}
          <button type="button" disabled={!ready || sign.isPending} className={btn.primary} onClick={async () => {
            if (!await confirm({ title: 'Sign the death record?', body: 'It can’t be changed after, and the record becomes read only.', yes: 'Sign' })) return
            sign.mutate({ ...q, diedAt: atLagos(day, time), checkedWith: checker, cause: cause.trim(), needsPolice: police === 'yes', familyToldAt: atLagos(day, told.at), familyToldHow: told.how, familyToldWho: told.who.trim(), burialToday: burial }, { onSuccess: setDone })
          }}>
            {!checker ? 'Pick who checked with you' : !cause.trim() ? 'Write the cause' : !told.who.trim() ? 'Say who in the family was told' : 'Sign the death record'}
          </button>
        </Panel>
      </div>
    </>
  )
}

// The doctor records a death. Opened from a record (?patient=) or an emergency case (?case=), or pick the patient here.
const DeathLive = () => {
  const [params] = useSearchParams()
  const [picked, setPicked] = useState<PatientSummary | null>(null)
  const erCaseId = params.get('case') ?? undefined
  const patientId = picked?.id ?? params.get('patient') ?? undefined
  const q = erCaseId && !picked ? { erCaseId } : { patientId }
  const prep = usePrepare(q)
  if (!q.patientId && !q.erCaseId) return (
    <>
      <PageHead title="Record a death" />
      <Panel label="Who"><Title>Who died?</Title><PatientPicker today={[]} patient={picked} onPick={setPicked} /></Panel>
    </>
  )
  if (prep.isPending) return <Loading label="Getting the record ready" />
  // After signing, prepare answers 409 (a death is recorded); keep the form so its signed view stays.
  if (prep.isError && !prep.data) return <ErrorCard title="We could not open this record." body={prep.error.message} />
  return <Form key={q.patientId ?? q.erCaseId} q={q} prep={prep.data!} />
}

export default DeathLive

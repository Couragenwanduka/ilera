import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Check, Note, Option, PageHead, Panel, Title } from '../../../components/ui'
import { btn, inputCls } from '../../../components/styles'
import { useRequestBed, useWards, usePrices, kobo } from '../../../lib/api'
import PatientPicker from './PatientPicker'
import { usePickedPatient } from './usePickedPatient'

const PLAN = ['Heart monitor', 'Observations every 2 hours', 'Observations every 4 hours', 'Nothing to eat after midnight', 'Keep their home medicines']

// Ask the bed manager for a bed. The ward nurse gets the reason and care plan once a bed is given. Real data.
const AdmitLive = () => {
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const wards = useWards()
  const prices = usePrices()
  const request = useRequestBed()
  const { patient, setPatient, today } = usePickedPatient(params.get('for'))
  const [why, setWhy] = useState('')
  const [ward, setWard] = useState<string | null>(null)
  const [plan, setPlan] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  const [home, setHome] = useState('')
  const [todayIso] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()))
  const flip = (x: string) => setPlan((ps) => (ps.includes(x) ? ps.filter((y) => y !== x) : [...ps, x]))
  const chosen = wards.data?.find((w) => w.id === ward)
  const first = patient?.name.split(' ')[0]
  const care = [...plan, ...(extra.trim() ? [extra.trim()] : [])]
  const visitId = params.get('visit') ?? undefined

  if (request.isSuccess) {
    return (
      <Panel label="Bed asked for" className="max-w-xl">
        <p aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-safe text-2xl text-[#1E6B43]">✓</p>
        <h1 className="font-display text-2xl font-bold">Bed asked for</h1>
        <p className="text-[15px]">{request.data.patient.name} is waiting for a bed on {request.data.ward}. The ward nurse gets your reason and care plan once the bed manager gives one.</p>
        <Link to="/" className={btn.primary}>Back to Today</Link>
      </Panel>
    )
  }

  return (
    <>
      <PageHead kicker="Ask the bed manager for a bed" title="Admit to a ward" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Patient">
            <Title>Patient</Title>
            <PatientPicker today={today} patient={patient} onPick={(p) => { setPatient(p); request.reset() }} />
          </Panel>
          <Panel label="Why">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Why <span className="sub font-normal">the ward team reads this first</span>
              <textarea rows={2} className={inputCls} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Chest pain with ECG changes. Watch the heart." />
            </label>
          </Panel>
          <Panel label="Care plan">
            <Title>Care plan for the nurses</Title>
            <div className="grid gap-3 sm:grid-cols-2">{PLAN.map((p) => <Check key={p} on={plan.includes(p)} onChange={() => flip(p)} label={p} />)}</div>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Anything else <span className="sub font-normal">optional</span>
              <input className={inputCls} value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={80} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Expected to go home <span className="sub font-normal">optional, your best guess · helps the bed manager plan</span>
              <input type="date" className={`${inputCls} sm:w-56`} min={todayIso} value={home} onChange={(e) => setHome(e.target.value)} />
            </label>
          </Panel>
        </div>
        <Panel label="Ward" className="self-start">
          <Title>Ward</Title>
          {wards.isPending && <Loading label="Loading wards" />}
          {wards.isError && <ErrorCard title="We could not load the wards." body={wards.error.message} />}
          <div role="radiogroup" aria-label="Ward" className="flex flex-col gap-2">
            {wards.data?.map((w) => (
              <Option key={w.id} on={ward === w.id} onClick={() => setWard(w.id)} title={w.name}
                sub={`${w.free === 0 ? `Full${w.cleaning ? ` · ${w.cleaning} being cleaned` : ''}` : `${w.free} ${w.free === 1 ? 'bed' : 'beds'} free`}${prices.data?.bedNight[w.code] ? ` · ${kobo(prices.data.bedNight[w.code])} a night` : ''}`} />
            ))}
          </div>
          {chosen?.free === 0 && <Note tone="kola">{chosen.name} is full. You can still ask: the bed manager sees the request as soon as a bed is cleaned.</Note>}
          {request.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{request.error.message} Nothing was sent.</p>}
          <button type="button" className={btn.primary} disabled={!patient || !ward || !why.trim() || request.isPending}
            onClick={async () => {
              if (!patient || !ward) return
              if (await confirm({ title: `Admit ${first}?`, body: `The bed manager is asked for a bed on ${chosen?.name}.`, yes: 'Admit' })) {
                request.mutate({ patientId: patient.id, visitId, wardId: ward, reason: why.trim(), carePlan: care, expectedDischarge: home || undefined })
              }
            }}>
            {request.isPending ? 'Sending…' : patient ? `Admit ${first}` : 'Pick a patient first'}
          </button>
          {(!why.trim() || !ward) && <p className="sub text-[13px]">To send, write why and choose a ward.</p>}
        </Panel>
      </div>
    </>
  )
}

export default AdmitLive

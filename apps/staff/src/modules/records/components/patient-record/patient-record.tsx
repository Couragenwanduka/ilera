import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Avatar, Panel, Pill, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { patient, RESULTS } from '@/lib/demo/data'
import NotFound from '@/components/not-found'
import { isLive } from '@/lib/config'
import RecordLive from './patient-record-live'

const TABS = ['Overview', 'Visits', 'Results', 'Medicines'] as const
type Tab = (typeof TABS)[number]

// Chiamaka's record is the full one; other demo patients get a shorter record.
const HISTORY: Record<string, Array<{ at: string; who: string; text: string }>> = {
  chiamaka: [
    { at: '10 Dec', who: 'Dr Okafor · Heart', text: 'Blood pressure check. Started amlodipine 5 mg.' },
    { at: '2 Nov', who: 'Dr Nwachukwu · General', text: 'Headaches and tiredness. Referred to Heart.' },
    { at: '4 Oct', who: 'Lab', text: 'Blood test. Cholesterol a little high.' },
  ],
}
const MEDS: Record<string, Array<[string, string]>> = {
  chiamaka: [['Amlodipine 5 mg', 'Once a day · since 10 Dec'], ['Atorvastatin 20 mg', 'Every night · since 9 Dec']],
  bola: [['Azithromycin 500 mg', 'Once a day · 3 days']],
  halima: [['Furosemide 40 mg', 'Every morning · on the ward'], ['Metformin 500 mg', 'Twice a day']],
}

// Ward patients have one more thing to do from their record.
const ACTIONS: Record<string, [string, string]> = { emeka: ['/theatre/book', 'Book a surgery'], rukayat: ['/discharge', 'Discharge'], halima: ['/theatre', 'See her surgery'] }

const RecordDemo = () => {
  const { id } = useParams()
  const p = patient(id)
  const [tab, setTab] = useState<Tab>('Overview')
  if (!p) return <NotFound />
  const history = HISTORY[p.id] ?? [{ at: 'Last month', who: 'Dr Okafor · Heart', text: `${p.concern}. Seen in clinic.` }]
  const meds = MEDS[p.id] ?? []
  const results = RESULTS.filter((r) => r.patientId === p.id)
  const bp = p.bp[p.bp.length - 1]
  const prev = p.bp[p.bp.length - 2]

  const visits = (
    <Panel label="Visit history"><Title>Visit history</Title>
      <ol className="flex flex-col gap-3">{history.map((h) => (
        <li key={h.at} className="flex gap-3 border-l-2 border-mist pl-3"><span className="flex flex-col"><span className="text-sm"><span className="font-semibold">{h.at}</span> <span className="sub">· {h.who}</span></span><span className="text-[15px]">{h.text}</span></span></li>
      ))}</ol>
    </Panel>
  )
  const medicines = (
    <Panel label="Current medicines"><Title>Current medicines</Title>
      {meds.length ? <ul className="flex flex-col gap-2">{meds.map(([n, s]) => <li key={n} className="flex flex-col rounded-xl bg-desk p-3"><span className="font-semibold">{n}</span><span className="sub text-[13px]">{s}</span></li>)}</ul> : <p className="sub text-sm">No medicines on record.</p>}
    </Panel>
  )
  const resultList = (
    <Panel label="Results"><Title>Results</Title>
      <ul className="flex flex-col gap-2">
        {p.id === 'chiamaka' && <li className="flex items-center justify-between rounded-xl bg-desk p-3"><span className="flex flex-col"><span className="font-semibold">ECG</span><span className="sub text-[13px]">2 Nov</span></span><Pill tone="safe">Normal</Pill></li>}
        {results.map((r) => <li key={r.id}><Link to={`/results?open=${r.id}`} className="flex items-center justify-between rounded-xl bg-desk p-3"><span className="flex flex-col"><span className="font-semibold">{r.title}</span><span className="sub text-[13px]">{r.date}</span></span><Pill tone={r.tone}>{r.verdict}</Pill></Link></li>)}
        {!results.length && p.id !== 'chiamaka' && <li className="sub text-sm">No results yet.</li>}
      </ul>
    </Panel>
  )

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm"><Link to="/patients" className="font-semibold text-indigo">Patients</Link> <span className="sub">/ {p.name}</span></nav>
      <Panel label="Patient">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar ini={p.ini} size={60} />
          <div className="flex flex-1 flex-col gap-1.5">
            <h1 className="font-display text-[28px] leading-tight font-bold">{p.name}</h1>
            <p className="sub text-sm">{p.age} · {p.sex === 'F' ? 'Female' : 'Male'} · <span className="font-mono">{p.no}</span> · patient since 2023</p>
            <div className="flex flex-wrap gap-1.5">
              {p.allergy ? <Pill tone="alarm">! Allergic to {p.allergy.toLowerCase()}</Pill> : <Pill tone="safe">No allergies</Pill>}
              <Pill>Blood group O+</Pill><Pill>Reads {p.reads}</Pill><Pill>Contact details encrypted</Pill>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {ACTIONS[p.id] && <Link to={ACTIONS[p.id][0]} className={btn.secondary}>{ACTIONS[p.id][1]}</Link>}
            <Link to={`/patients/${p.id}/note`} className={btn.primary}>Start visit note</Link>
          </div>
        </div>
        <div role="tablist" aria-label="Record" className="flex gap-1 border-b border-rule">
          {TABS.map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === t ? 'border-indigo text-indigo' : 'sub border-transparent'}`}>{t}</button>
          ))}
        </div>
      </Panel>

      {tab === 'Overview' && (
        <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
          <div className="flex flex-col gap-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="panel p-4"><p className="sub text-xs font-semibold">Blood pressure</p><p className="font-mono text-2xl">{bp}/{bp > 130 ? 86 : 80}</p><p className={`text-xs ${prev && bp > prev ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{prev ? (bp > prev ? `↑ Up from ${prev}` : `↓ Down from ${prev}`) : 'First reading'}</p></div>
              <div className="panel p-4"><p className="sub text-xs font-semibold">Pulse</p><p className="font-mono text-2xl">76</p><p className="sub text-xs">Steady</p></div>
              <div className="panel p-4"><p className="sub text-xs font-semibold">Weight</p><p className="font-mono text-2xl">64 kg</p><p className="sub text-xs">Down 1 kg</p></div>
            </div>
            {visits}
          </div>
          <div className="flex flex-col gap-5">
            {medicines}
            {resultList}
            <Panel label="Next of kin"><Title>Next of kin</Title>
              <p className="font-semibold">{p.id === 'chiamaka' ? 'Obinna Eze · Husband' : 'On file'}</p>
              <p className="sub font-mono text-sm">+234 803 ••• ••12</p>
              <p className="sub text-[13px]">The full number shows only when you call, and the call is logged.</p>
            </Panel>
          </div>
        </div>
      )}
      {tab === 'Visits' && visits}
      {tab === 'Results' && resultList}
      {tab === 'Medicines' && medicines}
    </>
  )
}

const RecordPage = () => (isLive ? <RecordLive /> : <RecordDemo />)

export default RecordPage

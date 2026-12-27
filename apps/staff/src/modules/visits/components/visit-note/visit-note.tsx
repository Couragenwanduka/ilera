import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Avatar, Note, PageHead, Panel, Switch, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { patient } from '@/lib/demo/data'
import { dayLabel, NOW } from '@/lib/time'
import NotFound from '@/components/not-found'
import { isLive } from '@/lib/config'
import NoteLive from './visit-note-live'

type Med = { name: string; dose: string; how: string; days: string; was?: string }
const FOLLOW = ['In 2 weeks', 'In 4 weeks', 'In 3 months', 'No follow-up']

const NoteDemo = () => {
  const confirm = useConfirm()
  const { id } = useParams()
  const p = patient(id)
  const isChiamaka = id === 'chiamaka'
  const [vitals, setVitals] = useState({ bp: '134/86', pulse: '74', weight: '64', temp: '36.8' })
  const [notes, setNotes] = useState(isChiamaka ? 'Taking amlodipine daily, no side effects. Still some morning headaches. BP lower than last visit but above target. Advised less salt and a 30-minute walk most days.' : '')
  const [diagnosis, setDiagnosis] = useState(isChiamaka ? 'High blood pressure · I10' : '')
  const [meds, setMeds] = useState<Med[]>(isChiamaka ? [{ name: 'Amlodipine', dose: '10 mg', how: 'Once a day', days: '30 days', was: '5 mg' }] : [])
  const [plain, setPlain] = useState(isChiamaka ? 'Your blood pressure is better, but still a little high. Take amlodipine 10 mg once a day. Less salt, and walk 30 minutes most days.' : '')
  const [translate, setTranslate] = useState(true)
  const [follow, setFollow] = useState('In 4 weeks')
  const [saved, setSaved] = useState(NOW)
  const [finished, setFinished] = useState(false)
  if (!p) return <NotFound />

  const setMed = (i: number, m: Partial<Med>) => setMeds((ms) => ms.map((x, j) => (j === i ? { ...x, ...m } : x)))
  const ready = notes.trim() && diagnosis.trim() && plain.trim()

  if (finished) {
    return (
      <Panel label="Visit finished" className="max-w-xl">
        <p aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-safe text-2xl text-[#1E6B43]">✓</p>
        <h1 className="font-display text-2xl font-bold">Visit finished</h1>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
          <li>{p.first} can read the plain-words note in the app now{translate && p.reads !== 'English' ? `, in English and ${p.reads}` : ''}.</li>
          {meds.length > 0 && <li>The prescription went to the pharmacy: {meds.map((m) => `${m.name} ${m.dose}`).join(', ')}.</li>}
          {follow !== 'No follow-up' && <li>{p.sex === 'F' ? 'She' : 'He'} gets a text to book a follow-up {follow.toLowerCase()}.</li>}
        </ul>
        <Link to="/" className={btn.primary}>Back to Today</Link>
      </Panel>
    )
  }

  return (
    <>
      <PageHead kicker={`${dayLabel()} · 10:30 · Room 3B`} title={`Visit note · ${p.name}`} right={<span className="sub self-center text-sm" role="status">Saved at <span className="font-mono">{saved}</span></span>} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Vitals">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['bp', 'Blood pressure'], ['pulse', 'Pulse'], ['weight', 'Weight, kg'], ['temp', 'Temp, °C']] as const).map(([k, label]) => (
                <label key={k} className="flex flex-col gap-1 text-[13px] font-semibold">{label}
                  <input className={`${inputCls} font-mono`} inputMode="decimal" value={vitals[k]} onChange={(e) => setVitals({ ...vitals, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </Panel>
          <Panel label="Notes">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Notes <span className="sub font-normal">only the care team sees these</span>
              <textarea rows={5} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Diagnosis
              <input className={inputCls} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Start typing, e.g. high blood pressure" />
            </label>
          </Panel>
          <Panel label="Medicine">
            <Title>Medicine</Title>
            {meds.map((m, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-2xl bg-desk p-3 2xl:grid-cols-4">
                <input aria-label="Medicine" className={inputCls} value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} placeholder="Medicine" />
                <span className="flex flex-col"><input aria-label="Dose" className={`${inputCls} font-mono`} value={m.dose} onChange={(e) => setMed(i, { dose: e.target.value })} placeholder="Dose" />{m.was && <span className="sub mt-0.5 text-xs">was {m.was}</span>}</span>
                <input aria-label="How often" className={inputCls} value={m.how} onChange={(e) => setMed(i, { how: e.target.value })} placeholder="How often" />
                <input aria-label="How long" className={inputCls} value={m.days} onChange={(e) => setMed(i, { days: e.target.value })} placeholder="How long" />
                <button type="button" className="sub col-span-2 justify-self-end text-sm font-semibold 2xl:col-span-4" onClick={async () => { if (await confirm({ title: 'Remove this medicine?', body: 'It comes off this prescription.', yes: 'Remove', tone: 'alarm' })) setMeds((ms) => ms.filter((_, j) => j !== i)) }} aria-label={`Remove ${m.name || 'medicine'}`}>Remove</button>
              </div>
            ))}
            <button type="button" className={btn.small + ' self-start'} onClick={() => setMeds([...meds, { name: '', dose: '', how: 'Once a day', days: '30 days' }])}>+ Add medicine</button>
            {p.allergy && <Note tone="alarm">! {p.first} is allergic to {p.allergy.toLowerCase()}. The pharmacy holds any medicine that clashes.</Note>}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel label={`What ${p.first} will read`}>
            <div className="flex items-center gap-2"><Avatar ini={p.ini} size={30} /><Title>What {p.first} will read</Title></div>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">In plain words
              <textarea rows={5} className={inputCls} value={plain} onChange={(e) => setPlain(e.target.value)} placeholder="Short sentences. No abbreviations." />
            </label>
            {p.reads !== 'English' && (
              <>
                <Switch on={translate} onChange={setTranslate} label={`Also send in ${p.reads}`} hint="Machine translated and labelled so. Doses stay in English." />
                {translate && <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">[{p.reads} translation appears here for a quick check before sending]</p>}
              </>
            )}
          </Panel>
          <Panel label="Follow-up">
            <Title>Follow-up</Title>
            <select aria-label="Follow-up" className={inputCls} value={follow} onChange={(e) => setFollow(e.target.value)}>{FOLLOW.map((f) => <option key={f}>{f}</option>)}</select>
          </Panel>
          <div className="flex gap-2">
            <button type="button" className={`${btn.secondary} flex-1`} onClick={() => setSaved(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date()))}>Save draft</button>
            <button type="button" className={`${btn.primary} flex-[1.4]`} disabled={!ready} onClick={async () => { if (await confirm({ title: 'Finish the visit?', body: 'The patient gets your note in plain words.', yes: 'Finish visit' })) { setFinished(true) } }}>Finish visit</button>
          </div>
          {!ready && <p className="sub text-[13px]">To finish, add notes, a diagnosis and the plain-words note.</p>}
        </div>
      </div>
    </>
  )
}

const NotePage = () => (isLive ? <NoteLive /> : <NoteDemo />)

export default NotePage

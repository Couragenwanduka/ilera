import { Adire, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/icons'
import { Avatar, Note, Panel, Pill, Title } from '../../components/ui'
import { btn, inputCls } from '../../components/styles'
import { dayLabel, NOW } from '../../lib/time'
import { isLive } from '../../lib/config'
import OnlineLive from './live/OnlineLive'

// Today's online visits. Opens on the list; the call starts only when the doctor lets the patient in.
// Demo only: no real call is made.
const VISITS = [
  { id: 'aisha', at: '12:00', name: 'Aisha Bello', ini: 'AB', why: 'Fast heartbeat at night', state: <Pill tone="safe">In the waiting room</Pill>, note: 'Joined early. Her signal is weak, so it will be voice only.', ready: true },
  { id: 'yemi', at: '14:30', name: 'Yemi Ogunleye', ini: 'YO', why: 'Chest pain, new', state: <Pill>Not joined yet</Pill>, note: 'Gets a text 10 minutes before.', ready: false },
]

const OnlinePageDemo = () => {
  const confirm = useConfirm()
  const [inCall, setInCall] = useState(false)
  const [started, setStarted] = useState('')
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(false)
  const [ended, setEnded] = useState(false)
  const [notes, setNotes] = useState('Fast heartbeat 3–4 nights a week, about 10 minutes. No chest pain. Drinks 3 cups of coffee a day.')
  const [ecg, setEcg] = useState(false)
  const [inPerson, setInPerson] = useState(false)
  const round = (on: boolean) => `flex h-12 w-12 items-center justify-center rounded-full ${on ? 'bg-white text-indigo' : 'bg-white/15 text-white'}`

  if (!inCall) return (
    <>
      <header className="flex flex-col gap-1">
        <p className="sub text-sm">{dayLabel()} · <span className="font-mono">{NOW}</span></p>
        <h1 className="font-display text-[30px] font-bold">Online visits</h1>
      </header>
      <Panel label="Today's online visits">
        <Title>Today · {VISITS.length} booked</Title>
        <ul className="flex flex-col">
          {VISITS.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-4 border-t border-line py-4 first:border-t-0 first:pt-0">
              <span className="w-14 font-mono text-[15px]">{v.at}</span>
              <Avatar ini={v.ini} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 font-semibold">{v.name} {v.state}</span>
                <span className="sub text-sm">{v.why} · {v.note}</span>
              </span>
              {v.ready
                ? <button type="button" className={btn.primary} onClick={async () => { if (await confirm({ title: 'Let Aisha in?', body: 'The call starts now.', yes: 'Let her in' })) { setStarted(NOW); setEnded(false); setInCall(true) } }}>Let Aisha in</button>
                : <Link to={`/patients/${v.id}`} className={btn.secondary}>See her record</Link>}
            </li>
          ))}
        </ul>
      </Panel>
      <Note>The call only starts when you let the patient in. They wait in the waiting room until then.</Note>
    </>
  )

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="sub text-sm"><button type="button" className="font-semibold text-indigo" onClick={() => setInCall(false)}>← Online visits</button> · started <span className="font-mono">{started}</span></p>
          <h1 className="font-display text-[30px] font-bold">Aisha Bello</h1>
        </div>
        <p className="chip rounded-xl px-3 py-2 text-sm">Next online: <span className="font-semibold">Yemi Ogunleye</span> at <span className="font-mono">14:30</span></p>
      </header>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section aria-label="Call" className="relative flex min-h-[460px] flex-col overflow-hidden rounded-3xl bg-indigo-deep text-white">
          <Adire color="#2B3690" opacity={0.5} />
          {ended ? (
            <div className="relative m-auto flex flex-col items-center gap-3 p-6 text-center">
              <p className="font-display text-2xl font-bold">Visit ended</p>
              <p className="text-[#C9D2F5]">Aisha gets your plain-words note once you finish it.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link to="/patients/aisha/note" className={btn.primary + ' bg-white! text-indigo!'}>Write the note</Link>
                <button type="button" className="h-12 rounded-2xl border border-white/30 px-5 font-semibold" onClick={() => setInCall(false)}>Back to online visits</button>
              </div>
            </div>
          ) : (
            <>
              <p className="relative m-4 self-start rounded-full bg-[#FCE9DC] px-3 py-1 text-sm font-semibold text-[#6B300A]">Aisha's signal is weak · voice only</p>
              <div className="relative m-auto flex flex-col items-center gap-3">
                <span className="rounded-full ring-4 ring-kola/70"><Avatar ini="AB" size={104} /></span>
                <p className="text-[#D3DAFA]">Aisha is talking</p>
              </div>
              <p className="absolute top-4 right-4 flex h-24 w-36 items-center justify-center rounded-2xl border-2 border-white/20 bg-[#141B5E] text-[13px]">{cam ? 'You · camera on' : 'You · camera off'}</p>
              <div className="relative m-5 flex items-center justify-center gap-3">
                <button type="button" aria-pressed={mic} aria-label={mic ? 'Microphone on' : 'Microphone off'} className={round(mic)} onClick={() => setMic(!mic)}><Icon name={mic ? 'mic' : 'micOff'} /></button>
                <button type="button" aria-pressed={cam} aria-label={cam ? 'Camera on' : 'Camera off'} className={round(cam)} onClick={() => setCam(!cam)}><Icon name={cam ? 'cam' : 'camOff'} /></button>
                <button type="button" className="h-12 rounded-full bg-alarm px-6 font-semibold" onClick={async () => { if (await confirm({ title: 'End the visit?', body: 'The call ends for you and Aisha.', yes: 'End visit', tone: 'alarm' })) { setEnded(true) } }}>End visit</button>
              </div>
            </>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <Panel label="Aisha at a glance">
            <Title right={<Link to="/patients/aisha" className="text-sm font-semibold text-indigo">Full record</Link>}>Aisha at a glance</Title>
            <p className="text-[15px]">41 · F · <span className="font-mono">PT-00904</span> · reads Hausa. Booked for a fast heartbeat at night. No allergies.</p>
            <dl className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-desk p-3"><dt className="sub text-xs font-semibold">Home BP, she typed</dt><dd className="font-mono text-xl">128/84</dd></div>
              <div className="rounded-2xl bg-[#FCE9DC] p-3"><dt className="text-xs font-semibold text-[#8A3F0E]">Pulse, she typed</dt><dd className="font-mono text-xl">96</dd></div>
            </dl>
          </Panel>
          <Panel label="Notes during the call">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Notes during the call
              <textarea rows={4} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <div className="flex gap-2">
              <button type="button" className={`${ecg ? btn.done : btn.secondary} flex-1`} onClick={async () => { if (ecg || await confirm({ title: 'Order an ECG?', body: 'Aisha gets a text with the lab\'s opening hours.', yes: 'Order ECG' })) { setEcg(!ecg) } }}>{ecg ? '✓ ECG ordered' : 'Order ECG'}</button>
              <button type="button" className={`${inPerson ? btn.done : btn.secondary} flex-1`} onClick={async () => { if (inPerson || await confirm({ title: 'Book her in person?', body: 'Aisha gets a text to pick a time.', yes: 'Book' })) { setInPerson(!inPerson) } }}>{inPerson ? '✓ She picks a time' : 'Book in person'}</button>
            </div>
            {ecg && <Note>Aisha gets a text with the lab's opening hours. No need to book.</Note>}
          </Panel>
        </div>
      </div>
    </>
  )
}

const OnlinePage = () => (isLive ? <OnlineLive /> : <OnlinePageDemo />)

export default OnlinePage

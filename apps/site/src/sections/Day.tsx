import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { STAFF_URL } from '../config'
import Person from './Person'
import { PEOPLE } from './cast'

const PIDGIN = 'Press am hard and fast. No stop until the ambulance people take over.'
const ENGLISH = 'Press hard and fast. Do not stop until the ambulance crew takes over.'

type Tone = 'g' | 'a' | 'r' | 'n'
const TONE: Record<Tone, string> = { g: 'bg-safe text-safe-ink', a: 'bg-amber text-amber-ink', r: 'bg-alarm-soft text-alarm', n: 'bg-paper text-muted' }

const Rows = ({ title, rows }: { title: string; rows: Array<[string, string, string, Tone]> }) => (
  <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-line bg-white p-3 sm:p-4">
    <p className="m-0 text-sm font-semibold">{title}</p>
    {rows.map(([a, b, c, t]) => (
      <p key={a + b} className="m-0 flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-sm sm:gap-3">
        <span className="w-12 flex-none font-mono text-muted">{a}</span><span className="min-w-0 flex-1 truncate">{b}</span>
        <span className={`flex-none rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[t]}`}>{c}</span>
      </p>
    ))}
  </div>
)

const Checks = ({ items }: { items: Array<[string, boolean]> }) => (
  <ul className="m-0 flex min-w-0 list-none flex-col gap-1.5 rounded-2xl border border-line bg-white p-3 sm:p-4">
    {items.map(([t, ok]) => (
      <li key={t} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold ${ok ? 'bg-safe text-safe-ink' : 'bg-amber text-amber-ink'}`}>
        <span aria-hidden="true">{ok ? '✓' : '!'}</span>{t}
      </li>
    ))}
  </ul>
)

const Coach = () => {
  const [english, setEnglish] = useState(false)
  return (
    <div aria-label="The CPR coach on a call" className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white p-4 sm:gap-4">
      <span className="flex flex-col items-center"><span className="font-display text-4xl font-bold">26</span><span className="max-w-[9ch] text-center text-[11px] leading-tight text-muted">minutes since the pain started</span></span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="cpr-beat flex h-12 w-12 flex-none items-center justify-center rounded-full bg-alarm text-sm font-bold text-white">Push</span>
          <span className="text-sm font-semibold">with the beat</span>
        </span>
        <span className="text-[15px]" lang={english ? 'en' : 'pcm'}>{english ? ENGLISH : PIDGIN}</span>
        <span className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="text-[13px] font-semibold text-indigo" onClick={() => setEnglish(!english)}>{english ? 'Show in Pidgin' : 'Show in English'}</button>
          <span className="rounded-full bg-safe px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-safe-ink">Van in 6 min</span>
        </span>
      </span>
    </div>
  )
}

type Moment = { photo?: [string, string]; person?: keyof typeof PEOPLE; time: string; place: string; who: string; colour: string; head: string; body: string; show: ReactNode; link?: [string, string] }
// Each role keeps the colour it has in the apps.
const DAY: Moment[] = [
  { photo: ['/photos/iv-drip.jpg', 'A nurse in a mask adjusts a drip by a hospital bed'], person: 'funke', time: '07:00', place: 'Ward 2', who: 'Nurses', colour: '#0F6B62', head: 'Handover written from what you already did.', body: 'The night nurse reads what was done and what is still due, bed by bed.',
    show: <Checks items={[['Vitals for Chiamaka', true], ['Check in Kelechi, walk-in', true], ['ECG for Kelechi, Dr Okafor asked', false]]} />, link: ['nurse', `${STAFF_URL}/sign-in?as=ENU-0233`] },
  { photo: ['/photos/doctor-emergency.jpg', 'A doctor in a white coat reads a patient file in a hospital corridor'], person: 'okafor', time: '10:42', place: 'Heart clinic', who: 'Doctors', colour: '#1A2370', head: 'Who is next, and what changed since last time.', body: 'Results that need the doctor come first, sorted by risk.',
    show: <Rows title="Up next" rows={[['11:00', 'Bola Adeyemi', '! Penicillin', 'a'], ['11:30', 'Ibrahim Musa', 'May not come', 'a'], ['12:00', 'Aisha Bello', 'Online', 'n']]} />, link: ['doctor', `${STAFF_URL}/sign-in?as=ENU-0412`] },
  { person: 'sani', time: '12:05', place: 'Pharmacy', who: 'Pharmacy', colour: '#6A2C5C', head: 'Every prescription checked before it is handed over.', body: 'Allergy and interaction checks on every order. Patients collect with a code.',
    show: <Rows title="Queue" rows={[['A-14', 'Amlodipine 5 mg', 'Ready', 'g'], ['A-15', 'Amoxicillin', '! Allergy', 'r'], ['A-16', 'Insulin', 'Low stock', 'a']]} />, link: ['pharmacy', `${STAFF_URL}/sign-in?as=ENU-0318`] },
  { person: 'funke', time: '14:10', place: 'Emergency line', who: 'Nurses', colour: '#B3261E', head: 'Hears "E no dey breathe". Starts coaching in 9 seconds.', body: 'The AI listens to the call in Pidgin or English. The nurse and the caller get the same beat to push to.',
    show: <Coach />, link: ['emergency line', `${STAFF_URL}/sign-in?as=ENU-0233`] },
  { photo: ['/photos/ambulance.jpg', 'Two ambulance crew lift a stretcher out of the back of an ambulance'], person: 'chidi', time: '14:25', place: 'In the van', who: 'Ambulance crew', colour: '#0E1624', head: 'The doctor sees his heart before he arrives.', body: 'ECG photo and vitals from the van, on 3G.',
    show: <Rows title="AMB-2 · Tunde Adeyemi, 71" rows={[['Pulse', '102', 'Back 14:27', 'g'], ['BP', '104/68', 'Watch', 'a'], ['ECG', 'Possible heart attack', 'Sent', 'r']]} />, link: ['ambulance crew', `${STAFF_URL}/sign-in?as=ENU-0527`] },
  { photo: ['/photos/theatre.jpg', 'A surgeon in a cap and mask at work in theatre'], time: '16:00', place: 'Theatre 1', who: 'Theatre', colour: '#1A2370', head: 'No surgery starts until every check is green.', body: 'Money can wait in an emergency. Safety never does.',
    show: <Checks items={[['Consent signed', true], ['Blood matched', true], ['Anaesthetist to see', false]]} />, link: ['theatre', `${STAFF_URL}/sign-in?as=ENU-0412`] },
  { person: 'toyin', time: '19:00', place: 'Admin office', who: 'Admin', colour: '#15172A', head: 'Money, beds, staff and vans in one view.', body: 'Beds free right now, ward by ward. HMO claims sent and tracked.',
    show: <Rows title="Tonight" rows={[['Beds', 'ICU · 4 of 4 full', 'Full', 'r'], ['Staff', 'Night shift', '12 on', 'g'], ['Vans', 'AMB-3 fuel low', 'Refill', 'a']]} />, link: ['admin', `${STAFF_URL}/sign-in?as=ENU-0101`] },
]

// Pick a time on the day's clock; one moment shows at a time.
const Day = () => {
  const [at, setAt] = useState(0)
  const m = DAY[at]
  const go = (i: number) => setAt((i + DAY.length) % DAY.length)
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const next = (at + (e.key === 'ArrowRight' ? 1 : -1) + DAY.length) % DAY.length
      go(next)
      document.getElementById(`day-tab-${next}`)?.focus()
    }
  }
  return (
    <section id="day" className="mx-auto flex max-w-7xl flex-col gap-8 px-5 lg:px-8 py-16">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-xs tracking-widest text-indigo">ONE DAY AT A HOSPITAL</span>
        <h2 className="m-0 font-display text-3xl font-bold md:text-4xl">From the morning handover to the night shift.</h2>
        <p className="m-0 max-w-[60ch] text-muted">Everyone sees the same patient, the same minute. Pick a time.</p>
      </div>
      <div role="tablist" aria-label="Times of the day" onKeyDown={keys} className="relative flex gap-1 overflow-x-auto pb-1">
        <span aria-hidden="true" className="absolute top-[13px] right-6 left-6 h-0.5 bg-line" />
        {DAY.map((d, i) => (
          <button key={d.time} id={`day-tab-${i}`} type="button" role="tab" aria-selected={at === i} aria-controls="day-panel" tabIndex={at === i ? 0 : -1} onClick={() => go(i)}
            className="relative flex min-w-[88px] flex-1 flex-col items-center gap-1.5 rounded-xl px-1 pb-2 text-center">
            <span aria-hidden="true" className={`h-7 w-7 rounded-full border-4 border-paper ${at === i ? 'scale-110' : 'opacity-60'}`} style={{ background: d.colour }} />
            <span className={`font-mono text-sm ${at === i ? 'font-semibold text-ink' : 'text-muted'}`}>{d.time}</span>
            <span className={`text-xs ${at === i ? 'font-semibold text-ink' : 'text-muted'}`}>{d.place}</span>
          </button>
        ))}
      </div>
      <div id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${at}`} className="grid min-h-[340px] grid-cols-1 items-center gap-6 rounded-[28px] p-5 text-white md:grid-cols-2 md:p-10" style={{ background: m.colour }}>
        <div className="flex min-w-0 flex-col gap-3">
          <span className="flex items-center gap-3">
            {/* A photo shows a stranger, so it never sits next to a demo character's name. */}
            {m.person && !m.photo && <span className="rounded-full ring-3 ring-white/30"><Person look={PEOPLE[m.person].look} size={48} /></span>}
            <span className="flex flex-col">
              <span className="font-semibold">{m.person && !m.photo ? PEOPLE[m.person].name : m.who}</span>
              <span className="font-mono text-sm text-white/75">{m.time} · {m.place}</span>
            </span>
          </span>
          <h3 className="m-0 font-display text-2xl font-bold md:text-3xl">{m.head}</h3>
          <p className="m-0 text-white/85">{m.body}</p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => go(at + 1)} className="flex h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold" style={{ color: m.colour }}>
              {at === DAY.length - 1 ? 'Back to 07:00' : `Next: ${DAY[at + 1].time}`} →
            </button>
            {m.link && <a href={m.link[1]} className="text-sm font-semibold text-white">See the {m.link[0]} screens</a>}
          </div>
        </div>
        <div className="flex min-w-0 flex-col text-ink">
          {m.photo && <img key={m.photo[0]} src={m.photo[0]} alt={m.photo[1]} loading="lazy" className={`h-48 w-full rounded-2xl object-cover sm:h-56 ${m.photo[0].includes('iv-drip') ? 'object-[center_22%]' : 'object-center'}`} />}
          <div className={m.photo ? 'relative -mt-10 mx-3 sm:mx-5' : ''}>{m.show}</div>
        </div>
      </div>
    </section>
  )
}

export default Day

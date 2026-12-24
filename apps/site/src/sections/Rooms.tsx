import { useState } from 'react'
import { PATIENT_URL, STAFF_URL } from '../config'

type Tone = 'g' | 'a' | 'r' | 'b' | 'n'
type Room = { name: string; short: string; colour: string; head: string; points: string[]; href: string; screen: string; time: string; rows: Array<[string, string, string, Tone]> }

// Each role gets its own colour, the same one it has in the apps.
const ROOMS: Record<string, Room> = {
  patient: { name: 'Patients', short: 'patient', colour: '#1F2A82', head: 'Book in 3 taps. Pay by transfer or HMO.', points: ['Choose a doctor and a time that suits you', 'Results explained in plain words', 'Your family can follow along'], href: PATIENT_URL, screen: 'Book a visit', time: 'Tue 29 Dec',
    rows: [['09:30', 'Dr Okafor · heart', 'Free', 'g'], ['10:30', 'Dr Okafor · heart', 'Picked', 'b'], ['11:00', 'Dr Bello · heart', 'Free', 'g'], ['Online', 'Video visit · 15 min', '₦10,000', 'n']] },
  doctor: { name: 'Doctors', short: 'doctor', colour: '#1A2370', head: 'Your whole day on one line.', points: ['Who is next, and what changed since last time', 'Results that need you, sorted by risk', 'Paged on any device when it is an emergency'], href: `${STAFF_URL}/sign-in`, screen: 'Up next', time: '10:42',
    rows: [['11:00', 'Bola Adeyemi', '! Penicillin', 'a'], ['11:30', 'Ibrahim Musa', 'May not come', 'a'], ['12:00', 'Aisha Bello', 'Online', 'b'], ['14:00', 'Theatre 1', 'Gallbladder', 'n']] },
  nurse: { name: 'Nurses', short: 'nurse', colour: '#0F6B62', head: 'The ward, the call line and the vans.', points: ['Vitals and medicines due, bed by bed', 'Emergency calls transcribed and triaged live', 'Handover written from what you already did'], href: `${STAFF_URL}/sign-in`, screen: 'Ward 2 · due now', time: '14:00',
    rows: [['Bed 3', 'Halima Yusuf · vitals', 'Due', 'a'], ['Bed 4', 'Musa Ibrahim · paracetamol', 'Given', 'g'], ['Bed 6', 'Ngozi Obi · check baby', 'Due', 'a'], ['Line 1', 'Emergency call', 'RED', 'r']] },
  pharmacy: { name: 'Pharmacy', short: 'pharmacy', colour: '#6A2C5C', head: 'Every prescription checked before it is handed over.', points: ['Allergy and interaction checks on every order', 'Stock and expiry dates in one place', 'Patients collect with a code, no queue'], href: `${STAFF_URL}/sign-in`, screen: 'Queue', time: '12:05',
    rows: [['A-14', 'Amlodipine 5 mg', 'Ready', 'g'], ['A-15', 'Amoxicillin', '! Allergy', 'r'], ['A-16', 'Insulin', 'Low stock', 'a'], ['A-17', 'Paracetamol', 'Packing', 'n']] },
  admin: { name: 'Admin', short: 'admin', colour: '#15172A', head: 'Money, beds, staff and vans in one view.', points: ['Beds free right now, ward by ward', 'HMO claims sent and tracked', 'Who did what, in the activity log'], href: `${STAFF_URL}/sign-in`, screen: 'Today', time: '09:00',
    rows: [['Beds', 'ICU · 4 of 4 full', 'Full', 'r'], ['Money', 'HMO claims sent', '₦2.4m', 'n'], ['Staff', 'Night shift', '12 on', 'g'], ['Vans', 'AMB-3 fuel low', 'Refill', 'a']] },
}
const TONE: Record<Tone, string> = { g: 'bg-safe text-safe-ink', a: 'bg-amber text-amber-ink', r: 'bg-alarm-soft text-alarm', b: 'bg-mist text-indigo', n: 'bg-paper text-muted' }

const Rooms = () => {
  const [pick, setPick] = useState('nurse')
  const r = ROOMS[pick]
  return (
    <section id="product" className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-16">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">One system. Five rooms<span className="hidden md:inline">, each in its own colour</span>.</h2>
        <p className="m-0 hidden max-w-[60ch] text-muted md:block">A nurse never opens the doctor's screen by mistake. Everyone sees the same patient, the same minute.</p>
      </div>
      <div role="tablist" aria-label="Who uses it" className="flex flex-wrap gap-2">
        {Object.entries(ROOMS).map(([k, x]) => (
          <button key={k} type="button" role="tab" aria-selected={pick === k} onClick={() => setPick(k)}
            className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${pick === k ? 'text-white' : 'border border-line bg-white text-ink'}`} style={pick === k ? { background: x.colour } : undefined}>
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: pick === k ? '#FFFFFF' : x.colour }} />{x.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={r.name} className="grid grid-cols-1 gap-6 rounded-[28px] p-5 text-white md:grid-cols-2 md:p-10" style={{ background: r.colour }}>
        <div className="flex min-w-0 flex-col gap-4">
          <span className="text-xs font-semibold tracking-widest text-white/70 uppercase">{r.name}</span>
          <h3 className="m-0 font-display text-2xl font-bold md:text-3xl">{r.head}</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">{r.points.map((p) => <li key={p} className="flex gap-2"><span aria-hidden="true">✓</span>{p}</li>)}</ul>
          <a href={r.href} className="mt-auto font-semibold text-white">See the {r.short} screens →</a>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-3 text-ink sm:p-4" aria-label={`Example ${r.short} screen`}>
          <p className="m-0 flex justify-between font-semibold">{r.screen}<span className="font-mono text-sm text-muted">{r.time}</span></p>
          {r.rows.map(([a, b, c, t]) => (
            <p key={a + b} className="m-0 flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-sm sm:gap-3">
              <span className="w-12 flex-none font-mono text-muted sm:w-14">{a}</span><span className="min-w-0 flex-1 truncate">{b}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[t]}`}>{c}</span>
            </p>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Rooms

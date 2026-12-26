import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '../../components/styles'
import { DIRECTORY, PATIENT_THREADS, TEAM_THREADS } from '../../lib/demo/data'
import MessagesView from '../shared/MessagesView'
import { isLive } from '../../lib/config'
import MessagesLive from '../shared/live/MessagesLive'

const ChangePrescription = () => {
  const confirm = useConfirm()
  const [changed, setChanged] = useState(false)
  return (
    <div className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-indigo/30 p-3.5">
      <p className="text-sm font-semibold">Change the prescription too?</p>
      <p className="text-sm"><span className="line-through opacity-60">Amoxicillin 500 mg</span> → <span className="font-semibold">Azithromycin 500 mg</span>, once a day, 3 days</p>
      <button type="button" className={`${changed ? btn.done : btn.primary} h-10! text-sm`} onClick={async () => { if (changed || await confirm({ title: 'Change the prescription?', body: 'Sani can prepare the new one straight away.', yes: 'Change it' })) { setChanged(!changed) } }}>{changed ? '✓ Changed · Sani can prepare it now' : 'Change prescription'}</button>
    </div>
  )
}

const MessagesPageDemo = () => (
  <MessagesView m={{
    kicker: 'Your team and your patients',
    team: TEAM_THREADS,
    patients: PATIENT_THREADS,
    seed: {
      sani: [
        { from: 'them', at: '11:26', text: "RX-3390 for Bola is on hold. Amoxicillin is a penicillin and his record says he's allergic to penicillin. What would you like instead?" },
        { from: 'me', at: '11:29', text: 'Thanks for catching it. Switch to azithromycin 500 mg, once a day for 3 days.' },
      ],
      funke: [{ from: 'them', at: '10:47', text: 'Kelechi is here, chest tightness. Vitals done, ECG on the way. Can you see him before 11:00?' }],
      bello: [{ from: 'them', at: 'Mon', text: 'Accepted Emeka for rehab. First session Thursday.' }],
      lab: [{ from: 'them', at: 'Mon', text: "Halima's sample needs a repeat. It clotted on the way." }],
      'p-chiamaka': [{ from: 'them', at: '09:12', text: 'Can I take the pill at night instead?' }],
      'p-aisha': [{ from: 'them', at: 'Yesterday', text: 'I typed my home blood pressure. 128/84, pulse 96.' }],
    },
    banner: { sani: <p className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#FBE4E2] px-3 py-1.5 text-[13px] text-[#7A1A14]"><span className="font-bold">!</span><span className="font-semibold">Allergy clash</span>· Amoxicillin 500 mg · <span className="font-mono">RX-3390</span></p> },
    card: { sani: <ChangePrescription /> },
    about: { sani: { name: 'Bola Adeyemi', to: '/patients/bola' } },
    directory: DIRECTORY,
    callTo: '/messages/call',
  }} />
)

const MessagesPage = () => (isLive ? <MessagesLive base="/messages" kicker="Your team and your patients" /> : <MessagesPageDemo />)

export default MessagesPage

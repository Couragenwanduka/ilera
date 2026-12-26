import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '../../components/styles'
import type { Person, Thread } from '../../lib/demo/data'
import MessagesView from '../shared/MessagesView'
import { isLive } from '../../lib/config'
import MessagesLive from '../shared/live/MessagesLive'

const THREADS: Thread[] = [
  { id: 'okafor', kind: 'doctor', ini: 'AO', name: 'Dr Adaeze Okafor', role: 'Doctor · Heart clinic', at: '10:49', preview: 'Do an ECG for Kelechi now', unread: true },
  { id: 'sani', kind: 'pharmacy', ini: 'SG', name: 'Sani Garba', role: 'Pharmacist', at: '09:15', preview: "Rukayat's take-home medicines are ready" },
  { id: 'kemi', kind: 'nurse', ini: 'KB', name: 'Kemi Balogun', role: 'Nurse · nights', at: '07:02', preview: 'Halima slept well, pulse 98 at 04:00' },
]
const DIRECTORY: Person[] = [
  { ini: 'AO', name: 'Dr Adaeze Okafor', where: 'Heart · Room 3B', status: 'In clinic, reply in 10 min', free: false, kind: 'doctor' },
  { ini: 'CN', name: 'Dr Chidi Nwachukwu', where: 'General · Room 3A', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'AL', name: 'Dr Amina Lawal', where: 'Doctor on call today', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'KB', name: 'Nurse Kemi Balogun', where: 'Ward 2 · nights', status: 'Off until 19:00', free: false, kind: 'nurse' },
  { ini: 'SG', name: 'Sani Garba', where: 'Pharmacist · ground floor', status: 'Free now', free: true, kind: 'pharmacy' },
]

const EcgTask = () => {
  const confirm = useConfirm()
  const [done, setDone] = useState(false)
  return (
    <div className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-accent/30 p-3.5">
      <p className="sub text-xs font-semibold">Task from Dr Okafor</p>
      <p className="text-sm font-semibold">ECG for Kelechi Okonkwo · now</p>
      <button type="button" className={`${done ? btn.done : btn.primary} h-10! text-sm`} onClick={async () => { if (done || await confirm({ title: 'Mark done and send the ECG?', body: 'Dr Okafor gets the ECG now.', yes: 'Send ECG' })) { setDone(!done) } }}>{done ? '✓ Done · ECG sent to Dr Okafor' : 'Mark done and send ECG'}</button>
    </div>
  )
}

const MessagesPageDemo = () => (
  <MessagesView m={{
    kicker: 'Doctors, pharmacy and your team',
    team: THREADS,
    seed: {
      okafor: [
        { from: 'me', at: '10:47', text: "Walk-in, Kelechi Okonkwo, 52. Chest feels tight since morning. BP 150/95, pulse 92. I've put him at the top." },
        { from: 'them', at: '10:49', text: "Thank you. Do an ECG now and send it to me. I'll see him straight after Bola." },
      ],
      sani: [{ from: 'them', at: '09:15', text: "Rukayat's take-home medicines are ready, RX-3395. Bisoprolol, 30 days." }],
      kemi: [{ from: 'them', at: '07:02', text: 'Halima slept well, pulse 98 at 04:00. Emeka asked for water at 03:00, no pain.' }],
    },
    card: { okafor: <EcgTask /> },
    about: { okafor: { name: 'Kelechi Okonkwo', to: '/nurse/vitals' } },
    directory: DIRECTORY,
    callTo: '/nurse/messages/call',
  }} />
)

const MessagesPage = () => (isLive ? <MessagesLive base="/nurse/messages" kicker="Your team" /> : <MessagesPageDemo />)

export default MessagesPage

import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '../../components/styles'
import type { Person, Thread } from '../../lib/demo/data'
import MessagesView from '../shared/MessagesView'
import { isLive } from '../../lib/config'
import MessagesLive from '../shared/live/MessagesLive'

const THREADS: Thread[] = [
  { id: 'okafor', kind: 'doctor', ini: 'AO', name: 'Dr Adaeze Okafor', role: 'Doctor · Heart clinic', at: '11:29', preview: 'Switch to azithromycin 500 mg', unread: true },
  { id: 'funke', kind: 'nurse', ini: 'FA', name: 'Nurse Funke Ade', role: 'Nurse · Ward 2', at: '09:12', preview: "Is Rukayat's bag ready?" },
  { id: 'store', kind: 'pharmacy', ini: 'CS', name: 'Central store', role: 'Supplies', at: 'Mon', preview: 'PO-1182 leaves today' },
]
const DIRECTORY: Person[] = [
  { ini: 'AO', name: 'Dr Adaeze Okafor', where: 'Heart · Room 3B', status: 'In clinic, reply in 10 min', free: false, kind: 'doctor' },
  { ini: 'CN', name: 'Dr Chidi Nwachukwu', where: 'General · Room 3A', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'AL', name: 'Dr Amina Lawal', where: 'Doctor on call today', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'TB', name: 'Dr Tunde Bello', where: 'Heart rehab · 2nd floor', status: 'Off until 14:00', free: false, kind: 'doctor' },
  { ini: 'FA', name: 'Nurse Funke Ade', where: 'Heart clinic · Ward 2', status: 'Free now', free: true, kind: 'nurse' },
  { ini: 'KB', name: 'Nurse Kemi Balogun', where: 'Ward 2 · nights', status: 'Off until 19:00', free: false, kind: 'nurse' },
  { ini: 'CS', name: 'Central store', where: 'Supplies', status: 'Open until 16:00', free: true, kind: 'pharmacy' },
]

const Changed = () => {
  const confirm = useConfirm()
  const [go, setGo] = useState(false)
  return (
    <div className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-accent/30 p-3.5">
      <p className="sub text-xs font-semibold">Prescription changed by Dr Okafor</p>
      <p className="text-sm"><span className="line-through">Amoxicillin 500 mg</span> → <span className="font-semibold">Azithromycin 500 mg</span>, once a day, 3 days</p>
      <p className="text-sm font-semibold text-[#1E6B43]">✓ Checked again at 11:30, no clashes</p>
      <button type="button" className={`${go ? btn.done : btn.primary} h-10! text-sm`} onClick={async () => { if (go || await confirm({ title: 'Prepare it now?', body: 'It moves to Preparing straight away.', yes: 'Prepare it' })) { setGo(!go) } }}>{go ? '✓ In Preparing' : 'Prepare it now'}</button>
    </div>
  )
}

const MessagesPageDemo = () => (
  <MessagesView m={{
    kicker: 'Doctors, nurses and the store',
    team: THREADS,
    seed: {
      okafor: [
        { from: 'me', at: '11:26', text: "RX-3390 for Bola is on hold. Amoxicillin is a penicillin and his record says he's allergic to penicillin. What would you like instead?" },
        { from: 'them', at: '11:29', text: 'Thanks for catching it. Switch to azithromycin 500 mg, once a day for 3 days.' },
      ],
      funke: [{ from: 'them', at: '09:12', text: "Is Rukayat's bag ready? Her family comes at 17:00." }],
      store: [{ from: 'them', at: 'Mon', text: 'PO-1182 leaves today: metformin, paracetamol and gloves. With you tomorrow.' }],
    },
    card: { okafor: <Changed /> },
    about: { okafor: { name: 'RX-3390 · Bola Adeyemi', to: '/pharmacy/safety' } },
    directory: DIRECTORY,
    callTo: '/pharmacy/messages/call',
  }} />
)

const MessagesPage = () => (isLive ? <MessagesLive base="/pharmacy/messages" kicker="Your team" /> : <MessagesPageDemo />)

export default MessagesPage

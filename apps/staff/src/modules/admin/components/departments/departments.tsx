import { naira } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import DepartmentsLive from './departments-live'

const DEPTS: Array<[string, string, string, number, string]> = [
  ['Heart', 'Ground floor · 08:00–17:00', '3 doctors · 6 nurses', 46, 'visits today'], ['General', 'Ground floor · 08:00–20:00', '4 doctors · 7 nurses', 72, 'visits today'],
  ['Children', '1st floor · 08:00–17:00', '3 doctors · 5 nurses', 38, 'visits today'], ["Women's health", '1st floor · 08:00–16:00', '2 doctors · 4 nurses', 31, 'visits today'],
  ['Eye', '2nd floor · 09:00–15:00', '1 doctor · 2 nurses', 27, 'visits today'], ['Pharmacy', 'Ground floor · 08:00–18:00', '6 pharmacists', 112, 'prescriptions today'],
]
const ROOMS: Array<[string, string, 'busy' | 'free' | 'clean' | 'lent']> = [
  ['Room 3A', 'Dr Nwachukwu (lent from General)', 'lent'], ['Room 3B', 'Dr Okafor', 'busy'], ['Room 3C', 'Being cleaned', 'clean'], ['Vitals bay 1', 'Nurse Funke', 'busy'],
  ['Vitals bay 2', 'Free', 'free'], ['Ward 2', '3 of 12 beds', 'busy'], ['Online room', '2 visits today, 14:00 on', 'busy'], ['ECG room', 'Booked 11:00', 'busy'],
]
const ROOM_CLS = { busy: 'bg-accent-soft', free: 'border-[1.5px] border-dashed border-line', clean: 'bg-[#FCE9DC]', lent: 'bg-[#FFF1D6]' }

const DepartmentsDemo = () => {
  const [sel, setSel] = useState('Heart')
  const heart = sel === 'Heart'
  return (
    <>
      <PageHead kicker="5 departments and the pharmacy" title="Departments" right={<button type="button" className={btn.secondary} disabled title="Not in this demo">Add a department</button>} />
      <div role="radiogroup" aria-label="Departments" className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {DEPTS.map(([n, w, who, c, l]) => (
          <button key={n} type="button" role="radio" aria-checked={sel === n} onClick={() => setSel(n)} className={`panel flex flex-col gap-1 p-4 text-left ${sel === n ? 'ring-2 ring-accent' : ''}`}>
            <span className="font-semibold">{n}</span><span className="sub text-xs">{w}</span><span className="text-[13px]">{who}</span>
            <span className="mt-1 font-display text-2xl font-bold">{c}</span><span className="sub text-xs">{l}</span>
          </button>
        ))}
      </div>
      {heart ? (
        <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
          <Panel label="Heart rooms right now">
            <Title right={<span className="flex gap-2"><Link to="/admin/staff/add" className={btn.small}>Add a doctor</Link><button type="button" className={btn.small} disabled title="Not in this demo">Add a room</button></span>}>Heart · rooms right now</Title>
            <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">{ROOMS.map(([r, w, k]) => <li key={r} className={`flex flex-col rounded-2xl p-3 ${ROOM_CLS[k]}`}><span className="text-xs font-semibold">{r}</span><span className="text-sm">{w}</span></li>)}</ul>
            <Note tone="kola">Room 3A is lent to General until 12:00. Heart has one room less.</Note>
          </Panel>
          <Panel label="How Heart books" className="self-start">
            <Title>Heart · how it books</Title>
            <dl className="flex flex-col divide-y divide-rule text-sm">
              {[['Visit length', '30 min'], ['Online visits', 'Afternoons'], ['Walk-ins', 'Yes, nurse decides how soon'], ['Fee', naira(15000)]].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="sub">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
            </dl>
          </Panel>
        </div>
      ) : <Note>The demo shows the rooms for Heart. Pick Heart to see them.</Note>}
    </>
  )
}

const DepartmentsPage = () => (isLive ? <DepartmentsLive /> : <DepartmentsDemo />)

export default DepartmentsPage

import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Note, PageHead, Panel, Pill } from '@/components/ui'
import { isLive } from '@/lib/config'
import PatientsLive from './patient-accounts-live'

// Accounts only: admin never sees medical records here.
const ROWS: Array<[string, string, string, string, string, string, 'Active' | 'New' | 'Check']> = [
  ['Chiamaka Eze', 'PT-00482', '0803 ••• •• 21', 'Igbo', '2 · mother, son', 'Today', 'Active'],
  ['Bola Adeyemi', 'PT-01177', '0812 ••• •• 07', 'English', '—', 'Today', 'New'],
  ['Ibrahim Musa', 'PT-00231', '0706 ••• •• 44', 'Hausa', '1 · wife', 'Today', 'Active'],
  ['Halima Yusuf', 'PT-00117', '0803 ••• •• 90', 'Hausa', '3 · children', 'On the ward', 'Active'],
  ['Yemi Ogunleye', 'PT-01302', '0905 ••• •• 18', 'Yoruba', '—', 'Today, online', 'New'],
  ['Danjuma Audu', 'PT-00788', '0701 ••• •• 63', 'Hausa', '—', '12 Dec', 'Check'],
]
const LANGS: Array<[string, number, string]> = [['English', 48, 'bg-accent'], ['Hausa', 22, 'bg-accent/70'], ['Igbo', 17, 'bg-accent/45'], ['Yoruba', 13, 'bg-kola']]
const STATS: Array<[string, string]> = [['8,412', 'patient accounts'], ['63', 'joined this week'], ['1,930', 'family members linked'], ['4', 'accounts to check']]

const PatientsDemo = () => {
  const confirm = useConfirm()
  const [q, setQ] = useState('')
  const [checked, setChecked] = useState(false)
  const rows = ROWS.filter((r) => !q || `${r[0]} ${r[1]}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead kicker="Accounts only" title="Patients" right={<input aria-label="Find a patient" className="h-11 w-64 rounded-xl border-[1.5px] border-line bg-white px-3.5" placeholder="Name or PT number" value={q} onChange={(e) => setQ(e.target.value)} />} />
      <Note>You can see accounts, not medical records. Phone numbers are partly hidden and stored encrypted.</Note>
      <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
        <dl className="grid grid-cols-2 gap-3">{STATS.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[26px] font-bold ${i === 3 ? 'text-[#8A3F0E]' : ''}`}>{i === 3 && checked ? '3' : n}</dd><dt className="sub text-sm">{l}</dt></div>)}</dl>
        <Panel label="Language they read">
          <p className="font-semibold">Language they read</p>
          <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={LANGS.map(([l, p]) => `${l} ${p}%`).join(', ')}>{LANGS.map(([l, p, c]) => <span key={l} className={c} style={{ width: `${p}%` }} />)}</div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">{LANGS.map(([l, p, c]) => <li key={l} className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${c}`} />{l} {p}%</li>)}</ul>
        </Panel>
      </div>
      <Panel label="Patient accounts" className="overflow-hidden p-0!">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Patient', 'Phone', 'Reads', 'Family', 'Last visit', 'Account'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map(([n, id, ph, rd, fam, last, acc]) => (
                <tr key={id} className="border-t border-rule">
                  <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{n}</span><span className="sub font-mono text-xs font-normal">{id}</span></th>
                  <td className="px-4 py-3 font-mono">{ph}</td><td className="px-4 py-3">{rd}</td><td className="px-4 py-3">{fam}</td><td className="px-4 py-3">{last}</td>
                  <td className="px-4 py-3">{acc === 'Check' ? (checked ? <Pill tone="safe">Checked · one phone kept</Pill> : <button type="button" className="rounded-full bg-[#FCE9DC] px-2.5 py-0.5 text-xs font-semibold text-[#8A3F0E]" onClick={async () => { if (await confirm({ title: 'Check this account?', body: 'Only one phone is kept on the account.', yes: 'Check' })) { setChecked(true) } }}>Two phones, check</button>) : <Pill tone={acc === 'New' ? 'indigo' : 'safe'}>{acc}</Pill>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="sub px-4 py-6 text-center">No account matches "{q}".</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}

const PatientsPage = () => (isLive ? <PatientsLive /> : <PatientsDemo />)

export default PatientsPage

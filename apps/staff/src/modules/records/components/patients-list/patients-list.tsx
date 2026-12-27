import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar, PageHead, Pill } from '@/components/ui'
import { inputCls } from '@/components/styles'
import { PATIENTS, type Patient } from '@/lib/demo/data'
import Spark from './spark'
import { isLive } from '@/lib/config'
import PatientsLive from './patients-list-live'

type Filter = 'all' | Patient['groups'][number]
const FILTERS: Array<{ key: Filter; label: string; count: number }> = [
  { key: 'all', label: 'All mine', count: 142 }, { key: 'today', label: 'Today', count: 11 }, { key: 'admitted', label: 'Admitted', count: 3 },
  { key: 'online', label: 'Online', count: 10 }, { key: 'look', label: 'Needs a look', count: 4 },
]
const STATS = [['142', 'under your care'], ['27', 'blood pressure going up'], ['9', 'overdue for a check'], ['3', 'on the ward now']]

const PatientsDemo = () => {
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const rows = PATIENTS.filter((p) => (filter === 'all' || p.groups.includes(filter)) && `${p.name} ${p.no}`.toLowerCase().includes(q.toLowerCase().trim()))

  return (
    <>
      <PageHead kicker="Heart clinic · your patients" title="Patients" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATS.map(([n, l], i) => (
          <div key={l} className="panel p-4"><p className={`font-display text-3xl font-bold ${i === 1 ? 'text-kola' : ''}`}>{n}</p><p className="sub text-sm">{l}</p></div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Show" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.key} role="tab" aria-selected={filter === f.key} type="button" onClick={() => setFilter(f.key)}
              className={`h-9 rounded-full px-3.5 text-sm font-semibold ${filter === f.key ? 'bg-ink text-white' : 'chip'}`}>
              {f.label} <span className="font-mono text-xs opacity-75">{f.count}</span>
            </button>
          ))}
        </div>
        <input type="search" aria-label="Find a patient" placeholder="Name or PT number" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} ml-auto max-w-[260px]`} />
      </div>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="sub bg-desk/70 text-left text-xs">
              {['Patient', 'Main concern', 'BP, last 4', 'Next', 'Reads', 'Flag'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} onClick={() => navigate(`/patients/${p.id}`)} className="cursor-pointer border-t border-rule hover:bg-desk/50">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <a href={`/patients/${p.id}`} onClick={(e) => { e.preventDefault(); navigate(`/patients/${p.id}`) }} className="flex items-center gap-3">
                    <Avatar ini={p.ini} size={34} />
                    <span className="flex flex-col"><span className="font-semibold text-indigo">{p.name}</span><span className="sub text-xs">{p.age} · {p.sex} · <span className="font-mono">{p.no}</span></span></span>
                  </a>
                </th>
                <td className="px-4 py-3">{p.concern}</td>
                <td className="px-4 py-3"><span className="flex items-center gap-2"><Spark values={p.bp} limit={130} label={`Top number: ${p.bp.join(', ')}`} /><span className="font-mono text-xs">{p.bp[p.bp.length - 1]}</span></span></td>
                <td className="px-4 py-3">{p.next}</td>
                <td className="px-4 py-3">{p.reads}</td>
                <td className="px-4 py-3">{p.flag ? <Pill tone={p.flag.tone}>{p.flag.text}</Pill> : <span className="sub">—</span>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="sub px-4 py-8 text-center">No patients match. Check the spelling or the PT number.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

const PatientsPage = () => (isLive ? <PatientsLive /> : <PatientsDemo />)

export default PatientsPage

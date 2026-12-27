import { useDeferredValue, useState } from 'react'
import { inputCls } from '@/components/styles'
import { Pill } from '@/components/ui'
import { useAccounts } from '../../hooks/use-admin'
import type { Account } from '../../types'

// Find one patient account by name or PT number. Shows accounts only, never records.
const PatientSearch = ({ label, picked, onPick, other }: { label: string; picked: Account | null; onPick: (a: Account | null) => void; other?: string }) => {
  const [q, setQ] = useState('')
  const query = useDeferredValue(q.trim())
  const found = useAccounts(query)
  if (picked) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{label}</span>
        <span className="flex items-center gap-3 rounded-2xl bg-desk p-3">
          <span className="flex flex-1 flex-col"><span className="font-semibold">{picked.name}</span><span className="sub font-mono text-xs">{picked.hospitalNumber}{picked.phoneEnd ? ` · phone ends ${picked.phoneEnd}` : ''}</span></span>
          {picked.hasApp ? <Pill tone="safe">Uses the app</Pill> : <Pill>Desk only</Pill>}
          <button type="button" className="text-sm font-semibold text-accent" onClick={() => onPick(null)}>Change</button>
        </span>
      </div>
    )
  }
  const rows = query ? (found.data?.accounts ?? []).filter((a) => a.id !== other).slice(0, 6) : []
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">{label}
        <input type="search" className={inputCls} placeholder="Name or PT number" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {query && (
        <ul className="flex flex-col gap-1" aria-label={`${label}: matches`}>
          {rows.map((a) => (
            <li key={a.id}><button type="button" className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2 text-left text-sm" onClick={() => { onPick(a); setQ('') }}>
              <span><span className="font-semibold">{a.name}</span> <span className="sub font-mono text-xs">{a.hospitalNumber}</span></span>
              <span className="sub text-xs">{a.phoneEnd ? `phone ends ${a.phoneEnd}` : ''}</span>
            </button></li>
          ))}
          {!found.isPending && !rows.length && <li className="sub text-sm">No patient matches.</li>}
        </ul>
      )}
    </div>
  )
}

export default PatientSearch

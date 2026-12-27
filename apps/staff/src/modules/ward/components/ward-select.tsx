import type { WardSummary } from '../types'

const WardSelect = ({ wards, id, onChange }: { wards: WardSummary[]; id: string | null; onChange: (id: string) => void }) => (
  <select aria-label="Ward" className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold" value={id ?? ''} onChange={(e) => onChange(e.target.value)}>
    {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
  </select>
)

export default WardSelect

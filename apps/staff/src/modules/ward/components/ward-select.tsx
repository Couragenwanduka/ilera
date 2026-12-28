import type { WardSummary } from '../types'
import Select from '@/components/select'

const WardSelect = ({ wards, id, onChange }: { wards: WardSummary[]; id: string | null; onChange: (id: string) => void }) => (
  <Select aria-label="Ward" size="compact" value={id ?? ''} onChange={onChange} options={wards.map((w) => ({ value: w.id, label: w.name }))} />
)

export default WardSelect

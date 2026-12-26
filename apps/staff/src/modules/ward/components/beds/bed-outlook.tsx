import { ErrorCard, Loading } from '@ilera/ui'
import { Panel, Title } from '@/components/ui'
import { useBedForecast } from '../../hooks/use-ward'
import type { BedDay } from '../../types'
import { shortDate } from '@/lib/format'

const cell = (d: BedDay) => (d.free <= 0 ? 'bg-[#15172A] text-white' : d.free <= 1 ? 'bg-[#FFF3E8] text-[#5C2507]' : 'bg-desk')

// Free beds on each ward for the next seven days: a plain count from the doctors' expected days
// home and past lengths of stay. For planning; it books and frees nothing.
const BedOutlook = () => {
  const f = useBedForecast()
  if (f.isPending) return <Loading label="Loading the bed outlook" />
  if (f.isError) return <ErrorCard title="We could not load the bed outlook." body={f.error.message} />
  const days = f.data.wards[0]?.days ?? []
  return (
    <Panel label="Next 7 days">
      <Title right={<span className="sub text-sm">free beds each night, a rough guess</span>}>Next 7 days</Title>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="sub text-left text-xs">
              <th scope="col" className="py-2 pr-3 font-semibold">Ward</th>
              {days.map((d, i) => <th key={d.date} scope="col" className="px-1 py-2 text-center font-semibold">{i === 0 ? 'Tonight' : shortDate(d.date)}</th>)}
              <th scope="col" className="min-w-40 py-2 pl-3 font-semibold">How it is guessed</th>
            </tr>
          </thead>
          <tbody>
            {f.data.wards.map((w) => (
              <tr key={w.wardId} className="border-t border-rule">
                <th scope="row" className="py-2 pr-3 text-left font-semibold">{w.name}<span className="sub block text-xs font-normal">{w.inUse} in, {w.waiting} waiting, {w.beds} beds</span></th>
                {w.days.map((d) => (
                  <td key={d.date} className="px-1 py-2 text-center">
                    <span className={`inline-block min-w-12 rounded-lg px-2 py-1 font-mono ${cell(d)}`} title={`${d.inUse} of ${w.beds} in use`}>
                      {d.free <= 0 ? (d.free < 0 ? `${-d.free} short` : 'Full') : d.free}
                    </span>
                  </td>
                ))}
                <td className="sub min-w-40 py-2 pl-3 text-xs">
                  {w.inUse + w.waiting === 0 ? 'Nobody in' : [
                    w.fromDoctor ? `${w.fromDoctor} by doctor's date` : null,
                    w.fromHistory ? `${w.fromHistory} by usual stay${w.usualStayDays != null ? ` (${w.usualStayDays} days)` : ''}` : null,
                    w.unknown ? `${w.unknown} with no guess, counted all week` : null,
                  ].filter(Boolean).join(' · ') || 'Waiting only'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub text-xs">{f.data.basis}</p>
    </Panel>
  )
}

export default BedOutlook

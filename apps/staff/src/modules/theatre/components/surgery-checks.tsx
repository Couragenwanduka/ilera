import { lagosTime } from '@/lib/format'
import { useTickCheck } from '../hooks/use-theatre'
import { CHECKS } from '../lib/format'
import type { Surgery } from '../types'

// The six checks before a surgery. Each tick records who and when.
const SurgeryChecks = ({ s }: { s: Surgery }) => {
  const tick = useTickCheck()
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        {CHECKS.map(([key, label]) => {
          const c = s.checks.find((x) => x.key === key)!
          return (
            <li key={key}>
              <button type="button" role="checkbox" aria-checked={c.done} disabled={s.status !== 'BOOKED' || tick.isPending}
                onClick={() => tick.mutate({ id: s.id, key, done: !c.done })}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${c.done ? 'bg-safe text-[#1E4D33]' : 'bg-[#FBE4E2] text-[#7A1A14]'}`}>
                <span aria-hidden="true" className="font-bold">{c.done ? '✓' : '!'}</span>
                <span className="flex flex-1 flex-col">{label}{c.done && c.doneBy && <span className="text-xs opacity-80">{c.doneBy}{c.doneAt ? ` · ${lagosTime(c.doneAt)}` : ''}</span>}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {tick.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{tick.error.message}</p>}
    </>
  )
}

export default SurgeryChecks

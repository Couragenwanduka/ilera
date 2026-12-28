import { useState } from 'react'
import { Note, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosDay } from '@/lib/format'
import { useExpectedHome } from '../../hooks/use-ward'
import type { Admission } from '../../types'

const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())

/** Not going home yet: move the expected day, so the bed forecast stays right. */
const ExpectedHome = ({ a }: { a: Admission }) => {
  const save = useExpectedHome()
  const [date, setDate] = useState(a.expectedDischarge ?? '')
  const changed = (date || null) !== a.expectedDischarge
  return (
    <Panel label="Expected day home">
      <Title>Expected day home</Title>
      <p className="text-sm">{a.expectedDischarge ? `Now ${lagosDay(`${a.expectedDischarge}T12:00:00+01:00`)}.` : 'None given.'} The bed forecast uses it.</p>
      <label className="flex flex-col gap-1 text-sm font-semibold">New day
        <input type="date" className={inputCls} min={lagosToday()} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {save.isError && <Note tone="alarm">{save.error.message}</Note>}
      <div className="flex gap-2">
        <button type="button" className={btn.small} disabled={!changed || save.isPending} onClick={() => save.mutate({ id: a.id, date: date || null })}>Save the day</button>
        {a.expectedDischarge && <button type="button" className={btn.small} disabled={save.isPending} onClick={() => { setDate(''); save.mutate({ id: a.id, date: null }) }}>Not sure yet</button>}
      </div>
    </Panel>
  )
}

export default ExpectedHome

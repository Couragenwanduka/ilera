import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Avatar, Check, PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import HandoverLive from './handover-live'

type Task = { id: string; what: string; when: string }
const TASKS: Task[] = [
  { id: 'a', what: 'Vitals for Chiamaka', when: 'done 10:24' }, { id: 'b', what: 'Check in Kelechi, walk-in', when: 'done 10:44' },
  { id: 'c', what: 'ECG for Kelechi', when: 'now · Dr Okafor asked' }, { id: 'd', what: 'Change Emeka’s dressing', when: '11:30 · Ward 2' },
  { id: 'e', what: 'Halima’s obs', when: '12:00 · every 4 hours' }, { id: 'f', what: 'Ibrahim’s blood sugar', when: '12:30 · before lunch' },
]
const ROWS = [
  { name: 'Halima Yusuf', bed: 'Bed 4', what: 'Heart failure, day 3. On fluid tablets.', changed: 'Pulse up at every check, 104 at 08:00.', watch: 'Pulse over 100: call the doctor on call.' },
  { name: 'Emeka Nwosu', bed: 'Bed 1', what: 'After heart attack. Walking with help.', changed: 'Dressing changed 11:30, clean and dry.', watch: 'Chest pain at night.' },
  { name: 'Rukayat Sule', bed: 'Bed 3', what: 'Going home today.', changed: 'Medicines ready at pharmacy, RX-3395.', watch: 'Family to pick her up by 17:00.' },
]

const HandoverDemo = () => {
  const confirm = useConfirm()
  const [tasks, setTasks] = useState(TASKS)
  const [done, setDone] = useState<Record<string, boolean>>({ a: true, b: true })
  const [draft, setDraft] = useState('')
  const [rows, setRows] = useState(ROWS)
  const [editing, setEditing] = useState(false)
  const [handed, setHanded] = useState(false)
  const n = tasks.filter((t) => done[t.id]).length
  const edit = (i: number, k: 'changed' | 'watch', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))

  return (
    <>
      <PageHead kicker={<>Night nurse: Kemi Balogun at <span className="font-mono">19:00</span></>} title="Handover" />
      <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
        <Panel label="My tasks" className="self-start">
          <Title right={<span className="sub text-sm" role="status">{n} of {tasks.length} done</span>}>My tasks</Title>
          <div className="h-2 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-teal transition-all" style={{ width: `${(n / tasks.length) * 100}%` }} /></div>
          <div className="flex flex-col gap-3">{tasks.map((t) => <Check key={t.id} on={!!done[t.id]} onChange={(v) => setDone({ ...done, [t.id]: v })} label={<span className={done[t.id] ? 'sub line-through' : ''}>{t.what}</span>} sub={t.when} />)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { setTasks([...tasks, { id: `t${Date.now()}`, what: draft.trim(), when: 'added by you' }]); setDraft('') } }}>
            <input aria-label="New task" className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task" />
            <button className={btn.small + ' h-auto'} disabled={!draft.trim()}>Add</button>
          </form>
        </Panel>
        <Panel label="Handover for Ward 2">
          <div className="flex flex-wrap items-center gap-3">
            <Title>Handover for Ward 2 · 3 patients</Title>
            <span className="ml-auto flex items-center gap-1.5"><Avatar ini="FA" kind="nurse" size={30} /><span aria-hidden="true">→</span><Avatar ini="KB" kind="nurse" size={30} /><span className="sr-only">From Nurse Funke to Nurse Kemi</span></span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs">{["Patient", "What's happening", 'What changed today', 'Watch for'].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.name} className="border-t border-rule align-top">
                    <th scope="row" className="px-3 py-3 text-left"><span className="block font-semibold">{r.name}</span><span className="sub text-xs font-normal">{r.bed}</span></th>
                    <td className="px-3 py-3">{r.what}</td>
                    <td className="px-3 py-3">{editing ? <textarea aria-label={`What changed today for ${r.name}`} rows={2} className={inputCls} value={r.changed} onChange={(e) => edit(i, 'changed', e.target.value)} /> : r.changed}</td>
                    <td className="px-3 py-3 font-semibold text-[#8A3F0E]">{editing ? <textarea aria-label={`Watch for, ${r.name}`} rows={2} className={inputCls} value={r.watch} onChange={(e) => edit(i, 'watch', e.target.value)} /> : r.watch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn.secondary} onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit notes'}</button>
            <button type="button" className={`${handed ? btn.done : btn.primary} flex-1`} onClick={async () => { if (handed || await confirm({ title: 'Hand over to Kemi?', body: 'She gets your notes and the tasks still to do.', yes: 'Hand over' })) { setHanded(!handed) } }}>{handed ? '✓ Kemi has it · she reads it before 19:00' : 'Hand over to Kemi'}</button>
          </div>
          {tasks.length - n > 0 && !handed && <p className="sub text-[13px]">{tasks.length - n} tasks not done go to Kemi with the handover.</p>}
        </Panel>
      </div>
    </>
  )
}

const HandoverPage = () => (isLive ? <HandoverLive /> : <HandoverDemo />)

export default HandoverPage

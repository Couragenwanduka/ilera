import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Check, Panel, Title } from '@/components/ui'
import { lagosTime } from '@/lib/format'
import { useAddTask, useTaskDone, useTaskReopen, useTasks } from '../hooks/use-ward'

// The ward's open tasks plus today's done ones. Anyone on the ward can tick one off.
const TasksPanel = ({ wardId }: { wardId: string | null }) => {
  const tasks = useTasks(wardId)
  const add = useAddTask()
  const done = useTaskDone()
  const reopen = useTaskReopen()
  const [draft, setDraft] = useState('')
  const list = tasks.data ?? []
  const n = list.filter((t) => t.doneAt).length
  const submit = (e: FormEvent) => { e.preventDefault(); if (draft.trim()) add.mutate({ what: draft.trim(), wardId: wardId ?? undefined }, { onSuccess: () => setDraft('') }) }
  const err = add.error ?? done.error ?? reopen.error ?? tasks.error

  return (
    <Panel label="Tasks" className="self-start">
      <Title right={list.length > 0 && <span className="sub text-sm" role="status">{n} of {list.length} done</span>}>Tasks</Title>
      {list.length > 0 && <div className="h-2 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-teal transition-all" style={{ width: `${(n / list.length) * 100}%` }} /></div>}
      <div className="flex flex-col gap-3">
        {list.map((t) => (
          <Check key={t.id} on={!!t.doneAt} onChange={(v) => (v ? done : reopen).mutate(t.id)}
            label={<span className={t.doneAt ? 'sub line-through' : ''}>{t.what}{t.patient ? ` · ${t.patient}` : ''}</span>}
            sub={t.doneAt ? `done ${lagosTime(t.doneAt)}${t.doneBy ? ` · ${t.doneBy}` : ''}` : t.dueAt ? `due ${lagosTime(t.dueAt)}` : t.createdBy ? `from ${t.createdBy}` : undefined} />
        ))}
        {tasks.isSuccess && !list.length && <p className="sub text-sm">No tasks. Add one below.</p>}
      </div>
      <form className="flex gap-2" onSubmit={submit}>
        <input aria-label="New task" className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task" maxLength={255} />
        <button className={`${btn.small} h-auto`} disabled={!draft.trim() || add.isPending}>Add</button>
      </form>
      {err && <p role="alert" className="text-sm text-alarm">! {err.message}</p>}
    </Panel>
  )
}

export default TasksPanel

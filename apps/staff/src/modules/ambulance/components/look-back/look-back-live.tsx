import { ErrorCard, Loading } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Choice, Note, PageHead, Panel, Title } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import { useAddLesson, useAmbulanceBoard, useLessonDone, useLookBack, useOnset } from '../../hooks/use-ambulance'
import type { Lesson, LessonKind, LookBack } from '../../types'

const TONE = ['bg-kola', 'bg-teal', 'bg-teal', 'bg-alarm', 'bg-teal', 'bg-teal']

const Lessons = ({ list, kind }: { list: Lesson[]; kind: LessonKind }) => {
  const done = useLessonDone()
  if (!list.length) return <p className="sub text-sm">{kind === 'LOST' ? 'Nothing noted yet.' : 'Nothing noted yet.'}</p>
  return (
    <ul className="flex flex-col gap-2">
      {list.map((l) => (
        <li key={l.id} className="flex flex-col gap-1 rounded-xl bg-desk p-3">
          <span className="font-semibold">{l.minutes != null ? <span className="font-mono">{l.minutes} min · </span> : null}{l.what}</span>
          {l.action && <span className="text-sm">Next time: {l.action}</span>}
          <span className="sub text-xs">{l.writtenBy} · {lagosDay(l.writtenAt)}</span>
          {kind === 'LOST' && l.action && (l.doneAt ? <span className="text-sm font-semibold text-[#1E6B43]">✓ Done by {l.doneBy}</span>
            : <button type="button" className={`${btn.small} self-start`} disabled={done.isPending} onClick={() => done.mutate(l.id)}>Mark done</button>)}
        </li>
      ))}
    </ul>
  )
}

const Detail = ({ lb }: { lb: LookBack }) => {
  const onset = useOnset()
  const add = useAddLesson()
  const [at, setAt] = useState('')
  const [f, setF] = useState<{ kind: LessonKind; minutes: string; what: string; action: string }>({ kind: 'LOST', minutes: '', what: '', action: '' })
  const legs = lb.legs.filter((l) => l.minutes != null)
  const total = legs.reduce((n, l) => n + (l.minutes ?? 0), 0)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    add.mutate({ id: lb.jobId, kind: f.kind, minutes: f.minutes ? Number(f.minutes) : undefined, what: f.what.trim(), action: f.action.trim() || undefined },
      { onSuccess: () => setF({ ...f, minutes: '', what: '', action: '' }) })
  }
  return (
    <>
      <Panel label="Where the minutes went">
        <Title right={lb.totalMinutes != null ? <span className="font-mono text-sm">{lb.totalMinutes} min in all</span> : undefined}>Where the minutes went</Title>
        {legs.length ? (
          <>
            <div className="flex h-12 overflow-hidden rounded-xl" role="img" aria-label={legs.map((l) => `${l.label} ${l.minutes} min`).join(', ')}>
              {legs.map((l, i) => <span key={l.key} className={`${TONE[i % TONE.length]} flex items-center justify-center border-r-2 border-white text-[11px] font-semibold text-white last:border-0`} style={{ width: `${((l.minutes ?? 0) / Math.max(total, 1)) * 100}%` }}>{l.minutes}</span>)}
            </div>
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">{lb.legs.map((l) => <li key={l.key} className="flex justify-between gap-2"><span>{l.label}</span><span className="font-mono">{l.minutes != null ? `${l.minutes} min` : '—'}</span></li>)}</ul>
          </>
        ) : <p className="sub text-sm">The job's times are not in yet.</p>}
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (at) onset.mutate({ id: lb.jobId, at: new Date(at).toISOString() }) }}>
          <label className="flex flex-col gap-1 text-sm font-semibold">When did it start (pain, fall, fit)?<input type="datetime-local" className={inputCls} value={at} onChange={(e) => setAt(e.target.value)} /></label>
          <button type="submit" className={btn.small} disabled={!at || onset.isPending}>Save</button>
        </form>
        {onset.isError && <Note tone="alarm">{onset.error.message}</Note>}
      </Panel>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel label="What cost time"><Title>What cost time</Title><Lessons list={lb.lost} kind="LOST" /></Panel>
        <Panel label="What went right"><Title>What went right</Title><Lessons list={lb.right} kind="RIGHT" /></Panel>
      </div>
      <Panel label="Add a note">
        <Title>Add a note</Title>
        <form onSubmit={submit} className="flex flex-col gap-2">
          <Choice label="Kind" value={f.kind} onChange={(kind) => setF({ ...f, kind })} options={[{ value: 'LOST', label: 'Cost time' }, { value: 'RIGHT', label: 'Went right' }]} />
          <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
            <input aria-label="Minutes" inputMode="numeric" placeholder="Minutes" className={inputCls} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
            <input aria-label="What happened" placeholder="What happened" className={inputCls} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} />
          </div>
          {f.kind === 'LOST' && <input aria-label="What we do next time" placeholder="What we do next time (optional)" className={inputCls} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} />}
          {add.isError && <Note tone="alarm">{add.error.message}</Note>}
          <button type="submit" className={`${btn.small} self-start`} disabled={!f.what.trim() || add.isPending}>Add</button>
        </form>
      </Panel>
    </>
  )
}

// Looking back at a finished job, to learn where the minutes went. No blame: what to change.
const LookBackLive = () => {
  const board = useAmbulanceBoard()
  const [picked, setPicked] = useState<string | null>(null)
  const id = picked ?? board.data?.recent[0]?.id ?? null
  const lb = useLookBack(id)
  if (board.isPending) return <Loading label="Loading jobs" />
  if (board.isError) return <ErrorCard title="We could not load jobs." body={board.error.message} />

  return (
    <>
      <PageHead kicker={lb.data ? `${lb.data.reference} · ${lb.data.complaint}${lb.data.destination ? ` · to ${lb.data.destination}` : ''}` : 'Finished jobs'} title="Look back"
        right={board.data.recent.length > 0 && (
          <select aria-label="Job" className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold" value={id ?? ''} onChange={(e) => setPicked(e.target.value)}>
            {board.data.recent.map((j) => <option key={j.id} value={j.id}>{j.reference} · {lagosTime(j.createdAt)} · {j.complaint.slice(0, 30)}</option>)}
          </select>
        )} />
      {!id && <p className="sub">No finished jobs yet.</p>}
      {lb.isPending && id && <Loading label="Loading" />}
      {lb.isError && <ErrorCard title="We could not load this job." body={lb.error.message} />}
      {lb.data && <Detail key={lb.data.jobId} lb={lb.data} />}
    </>
  )
}

export default LookBackLive

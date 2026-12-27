import { ErrorCard, Loading } from '@ilera/ui'
import { useRef, useState } from 'react'
import { lagosTime } from '@/lib/format'
import { useCrewClear, useCrewHold, useCrewScene, useCrewSos } from '../../hooks/use-ambulance'

const REASONS = ['Crowd at the scene', 'Fighting or weapons', 'Fire or fuel', 'Traffic, not safe to stop', 'Other danger']

// The crew wait short of an unsafe scene, then go in. Help is a one-second hold, with no confirm.
const SceneRiskLive = () => {
  const scene = useCrewScene()
  const hold = useCrewHold()
  const clear = useCrewClear()
  const sos = useCrewSos()
  const [pressing, setPressing] = useState(false)
  const timer = useRef(0)
  if (scene.isPending) return <Loading label="Loading the job" />
  if (scene.isError) return <ErrorCard title="No job open for your van." body={scene.error.message} />
  const s = scene.data
  if (!s) return <ErrorCard title="No job open for your van." />
  const sent = !!s.sosAt
  // A one-second hold, so a tap in a pocket does not call for help. Enter works at once.
  const start = () => { if (sent || sos.isPending) return; setPressing(true); timer.current = window.setTimeout(() => { setPressing(false); sos.mutate() }, 1000) }
  const stop = () => { window.clearTimeout(timer.current); setPressing(false) }
  const err = hold.error ?? clear.error ?? sos.error

  return (
    <>
      <section className="flex flex-col gap-1">
        <p className="text-[13px] text-[#C8D2E2]">{s.van} · {s.job}</p>
        <h1 className="font-display text-2xl font-bold" aria-live="polite">{s.holding ? 'Waiting short of the scene' : s.clearedAt ? 'Go in now' : 'Is the scene safe?'}</h1>
      </section>
      {s.holding ? (
        <p className="rounded-2xl bg-[#E0782F] p-4 text-[15px] font-semibold">Holding since {s.heldAt ? lagosTime(s.heldAt) : ''}: {s.reason}. Control can see this. Go in when the police say it is safe.</p>
      ) : s.clearedAt ? (
        <p className="rounded-2xl bg-[#2EC4A6] p-4 text-[15px] font-semibold text-[#0E1624]">Cleared at {lagosTime(s.clearedAt)}. Go to the patient.</p>
      ) : null}
      {s.holding
        ? <button type="button" disabled={clear.isPending} className="h-14 rounded-2xl bg-white text-base font-semibold text-[#0E1624]" onClick={() => clear.mutate()}>It is safe now, going in</button>
        : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-[#C8D2E2]">Not safe? Wait short and tell control why:</p>
            <div className="grid grid-cols-2 gap-2">
              {REASONS.map((r) => <button key={r} type="button" disabled={hold.isPending} onClick={() => hold.mutate(r)} className="min-h-12 rounded-2xl border border-[#3A4A66] px-3 text-sm font-semibold">{r}</button>)}
            </div>
          </div>
        )}
      {err && <p role="alert" className="rounded-2xl bg-[#3A1E22] p-3 text-sm">! {err.message}</p>}
      <button type="button" aria-pressed={sent} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onKeyDown={(e) => { if (e.key === 'Enter' && !sent) sos.mutate() }}
        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-4 py-4 select-none transition-transform ${pressing ? 'scale-[0.98]' : ''} ${sent ? 'bg-[#2EC4A6] text-[#0E1624]' : 'bg-alarm text-white'}`}>
        <span className="text-lg font-bold">{sent ? (s.sosSeenAt ? `Control has it · ${s.sosSeenBy ?? ''}` : 'Help is coming · control is told') : pressing ? 'Keep holding…' : 'Hold for help'}</span>
        <span className="text-[13px] opacity-90">{sent ? `Sent ${lagosTime(s.sosAt!)}${s.sosBy ? ` by ${s.sosBy}` : ''}` : 'If anyone threatens you'}</span>
      </button>
    </>
  )
}

export default SceneRiskLive

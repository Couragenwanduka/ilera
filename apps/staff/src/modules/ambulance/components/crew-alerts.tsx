import { lagosTime } from '@/lib/format'
import { useAlerts, useSosSeen } from '../hooks/use-ambulance'

// Crews holding short of a scene, and calls for help. A call for help is answered in one tap.
const CrewAlerts = () => {
  const alerts = useAlerts()
  const seen = useSosSeen()
  const list = alerts.data ?? []
  if (!list.length) return null
  return (
    <section aria-label="Crew alerts" aria-live="assertive" className="flex flex-col gap-2">
      {list.map((a) => (
        <div key={a.jobId} className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ${a.sosAt && !a.sosSeenAt ? 'page-pulse bg-alarm text-white' : 'bg-[#FCE9DC] text-[#6B300A]'}`}>
          <span className="flex flex-1 flex-col">
            <span className="font-semibold">{a.van} · {a.job}: {a.sosAt ? `CALLED FOR HELP ${lagosTime(a.sosAt)}${a.sosBy ? ` · ${a.sosBy}` : ''}` : `holding short since ${a.heldAt ? lagosTime(a.heldAt) : ''}`}</span>
            {a.reason && <span className="text-sm">{a.reason}</span>}
            {a.sosSeenAt && <span className="text-sm">Seen by {a.sosSeenBy} at {lagosTime(a.sosSeenAt)}. Call the police and the crew.</span>}
          </span>
          {a.sosAt && !a.sosSeenAt && (
            <button type="button" disabled={seen.isPending} onClick={() => seen.mutate(a.jobId)} className="h-11 rounded-xl bg-white px-4 font-semibold text-alarm">I've got it, calling them</button>
          )}
        </div>
      ))}
      {seen.isError && <p role="alert" className="text-sm text-alarm">! {seen.error.message}</p>}
    </section>
  )
}

export default CrewAlerts

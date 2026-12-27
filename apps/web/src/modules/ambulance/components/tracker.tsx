import { HOSPITAL } from '@/lib/demo/world'
import { lagosDayTime } from '@/lib/time'
import type { Trip } from '../types'

const OPEN = ['NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING']

const time = (iso: string | null) => (iso ? lagosDayTime(iso).split(', ')[1] : null)

// Where an emergency trip has got to. Family following it get no "ask again" buttons.
const Tracker = ({ t, onAgain }: { t: Trip; onAgain?: () => void }) => {
  const steps: Array<[string, string | null, string]> = [
    ['Request sent', time(t.createdAt), 'A nurse is calling you to check. Keep your phone close.'],
    [t.van ? `${t.van} is on the way` : 'Ambulance on the way', time(t.dispatchedAt), t.crew.length ? `${t.crew.join(' and ')} are coming.` : 'Open the gate and turn on a light if you can.'],
    ['The crew is with you', time(t.onSceneAt), ''],
    [`Going to ${t.destination === 'This hospital' ? HOSPITAL.name : t.destination}`, time(t.transportingAt), ''],
    ['Arrived', time(t.atHospitalAt), ''],
  ]
  const at = [t.createdAt, t.dispatchedAt, t.onSceneAt, t.transportingAt, t.atHospitalAt].filter(Boolean).length
  const ended = t.status === 'CANCELLED' || t.status === 'PASSED_ON'
  return (
    <>
      {ended ? (
        <section role="status" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <span className="font-display text-xl font-bold">{t.status === 'PASSED_ON' ? 'Another ambulance service is coming' : 'This request was closed'}</span>
          <span className="text-[15px]">{t.status === 'PASSED_ON' ? 'They were closer. The nurse tells you who is coming. If anything gets worse, call now.' : 'If you still need help, call now or ask again.'}</span>
          <a href={`tel:${HOSPITAL.emergencyLine}`} className="flex h-12 items-center justify-center rounded-2xl bg-alarm font-semibold text-white no-underline">Call {HOSPITAL.emergencyLine}</a>
          {onAgain && <button type="button" onClick={onAgain} className="h-12 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Ask for an ambulance again</button>}
        </section>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
          {steps.map(([title, when, sub], i) => {
            const done = i < at
            const now = i === at - 1 && OPEN.includes(t.status)
            return (
              <li key={title} className={`flex gap-3 rounded-3xl p-4 ${now ? 'bg-indigo text-white' : 'bg-white'} ${done ? '' : 'opacity-50'}`}>
                <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-sm font-bold ${done ? (now ? 'bg-white text-indigo' : 'bg-safe text-safe-ink') : 'bg-mist'}`}>{done ? '✓' : ''}</span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold">{title}</span>
                  {now && sub && <span className="text-[13px] opacity-90">{sub}</span>}
                </span>
                {when && <span className="font-mono text-[13px]">{when}</span>}
              </li>
            )
          })}
        </ol>
      )}
      <p className="m-0 text-[13px] text-muted">{t.reference} · {t.complaint} · {t.locationText}</p>
      <span className="rounded-xl bg-safe px-3 py-2 text-sm font-semibold text-safe-ink">No payment is needed now.</span>
      {onAgain && !OPEN.includes(t.status) && !ended && <button type="button" onClick={onAgain} className="h-12 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Ask for an ambulance again</button>}
    </>
  )
}

export default Tracker

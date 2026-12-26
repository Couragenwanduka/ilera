import { useState } from 'react'
import { useParams } from 'react-router'
import { Adire } from '@ilera/ui'
import Screen from '../../components/Screen'
import { useAppointment } from '../booking/queries'
import { drName } from '../booking/names'
import { dayParts, hhmm } from '../../lib/time'
import { useSession } from '../auth/session'
import { API_MODE } from '../../lib/config'
import OnlineVisitLive from './live/OnlineVisitLive'

// The waiting room before an online visit. Calls are not wired up yet:
// the join buttons only show what would happen.
const Toggle = ({ on, label, onClick, path }: { on: boolean; label: string; onClick: () => void; path: string }) => (
  <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
    className={`flex h-13 w-13 items-center justify-center rounded-full ${on ? 'bg-white text-indigo' : 'bg-white/15 text-white'}`}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />{!on && <path d="M4 4l16 16" />}
    </svg>
  </button>
)

const OnlineVisitDemo = () => {
  const { id } = useParams()
  const me = useSession()!.me
  const visit = useAppointment(id)
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(false)
  const [joined, setJoined] = useState<null | 'voice' | 'video'>(null)
  const v = visit.data

  return (
    <Screen title="Online visit" back={`/visits/${id}`}>
      {v && (
        <p className="m-0 text-sm text-muted">
          Booked with {drName(v.doctorName)} · {dayParts(v.appointmentDate).long} · <span className="font-mono">{hhmm(v.appointmentTime)}</span>
        </p>
      )}
      <section className="relative flex aspect-[4/5] flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-indigo-deep text-white">
        <Adire color="#2F3C99" opacity={0.5} />
        <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-peach font-display text-3xl font-bold text-amber-ink">
          {me.firstName[0]}{me.lastName[0]}
        </span>
        <span className="relative text-sm text-soft">{cam ? 'Camera on' : 'Camera off · you can still talk'}</span>
        <div className="absolute bottom-5 flex gap-4">
          <Toggle on={mic} label={mic ? 'Microphone on' : 'Microphone off'} onClick={() => setMic(!mic)} path="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
          <Toggle on={cam} label={cam ? 'Camera on' : 'Camera off'} onClick={() => setCam(!cam)} path="M3 7h12v10H3zM15 10l6-3v10l-6-3" />
        </div>
      </section>

      <p className="m-0 flex gap-2 rounded-2xl bg-amber px-4 py-3 text-sm text-amber-ink">
        <span aria-hidden="true" className="font-bold">!</span>Weak signal. Voice will work better than video.
      </p>

      {joined ? (
        <p role="status" className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">
          Demo: this would open the {joined} call. Calls are not connected yet.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => setJoined('voice')} className="h-14 rounded-2xl bg-indigo font-semibold text-white">Join with voice</button>
          <button type="button" onClick={() => setJoined('video')} className="h-14 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Join with video</button>
        </div>
      )}
      <p className="m-0 text-center text-[13px] text-muted">Opens 5 minutes before · voice uses less data</p>
    </Screen>
  )
}

const OnlineVisitPage = () => (API_MODE === 'live' ? <OnlineVisitLive /> : <OnlineVisitDemo />)

export default OnlineVisitPage

import { Audio, useCall, Video } from '@ilera/call'
import { Adire, ErrorCard } from '@ilera/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Screen from '../../../components/Screen'
import { calls, type CallInfo } from '../../../lib/api/messages'
import { useSession } from '../../auth/session'

const Round = ({ on, label, onClick, path }: { on: boolean; label: string; onClick: () => void; path: string }) => (
  <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
    className={`flex h-13 w-13 items-center justify-center rounded-full ${on ? 'bg-white text-indigo' : 'bg-white/15 text-white'}`}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />{!on && <path d="M4 4l16 16" />}
    </svg>
  </button>
)
const MIC = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3'
const CAM = 'M3 7h12v10H3zM15 10l6-3v10l-6-3'

/** In the visit. The doctor's voice and picture in, ours out. */
const InCall = ({ call, withCamera, onLeave }: { call: CallInfo; withCamera: boolean; onLeave: () => void }) => {
  const c = useCall({ getPass: () => calls.pass(call.id), startWithCamera: withCamera })
  const doctor = c.remotes[0]
  const picture = doctor?.screen ?? doctor?.video
  return (
    <>
      <section aria-label="Online visit" className="relative flex aspect-[4/5] flex-col items-center justify-center overflow-hidden rounded-3xl bg-indigo-deep text-white">
        {picture ? <Video track={picture} className="absolute inset-0 h-full w-full object-cover" /> : <Adire color="#2F3C99" opacity={0.5} />}
        {c.remotes.map((r) => r.audio && <Audio key={r.peerId} track={r.audio} />)}
        {!picture && <span className="relative text-center text-[15px]">{c.state === 'connecting' ? 'Connecting…' : doctor ? `${call.with?.name ?? 'Your doctor'} · voice${doctor.micOff ? ' · microphone off' : ''}` : 'Waiting for your doctor…'}</span>}
        {c.local && <div className="absolute top-4 right-4 h-28 w-20 overflow-hidden rounded-xl border-2 border-white/30"><Video track={c.local} mirror className="h-full w-full object-cover" /></div>}
        <div className="absolute bottom-5 flex gap-4">
          <Round on={c.micOn} label={c.micOn ? 'Turn microphone off' : 'Turn microphone on'} onClick={() => c.setMic(!c.micOn)} path={MIC} />
          {c.canVideo && <Round on={c.camOn} label={c.camOn ? 'Turn camera off' : 'Turn camera on'} onClick={() => c.setCam(!c.camOn)} path={CAM} />}
        </div>
      </section>
      {c.problem && <p role="alert" className="m-0 rounded-2xl bg-amber px-4 py-3 text-sm text-amber-ink"><span aria-hidden="true" className="font-bold">! </span>{c.problem}</p>}
      {c.state === 'dropped' && <button type="button" onClick={c.retry} className="h-14 rounded-2xl bg-indigo font-semibold text-white">Connect again</button>}
      <button type="button" onClick={() => { c.leave(); onLeave() }} className="h-14 rounded-2xl bg-alarm font-semibold text-white">Leave the visit</button>
      <p className="m-0 text-center text-[13px] text-muted">Not recorded. Weak signal? Turn your camera off; voice uses less data.</p>
    </>
  )
}

// The waiting room for an online visit, with real data. It tells the hospital we are here every
// 5 seconds; when the doctor lets us in, the call is ready to join.
const OnlineVisitLive = () => {
  const { id } = useParams()
  const me = useSession()!.me
  const qc = useQueryClient()
  const [cam, setCam] = useState(false)
  const [joined, setJoined] = useState(false)
  const [left, setLeft] = useState(false)
  const wait = useQuery({ queryKey: ['online-wait', id], queryFn: () => calls.waiting(id!), refetchInterval: 5_000, refetchIntervalInBackground: true, enabled: !left })
  const call = wait.data?.call ?? null
  const doctor = wait.data?.doctor ?? 'your doctor'

  if (left || (joined && !call)) {
    return (
      <Screen title="Online visit" back={`/visits/${id}`}>
        <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <span className="font-display text-xl font-bold">The visit has ended</span>
          <span className="text-[15px]">Your doctor writes up the visit in plain words. You will see it with your visits.</span>
        </section>
        <Link to={`/visits/${id}`} className="flex h-14 items-center justify-center rounded-2xl bg-indigo font-semibold text-white no-underline">Back to the visit</Link>
      </Screen>
    )
  }

  return (
    <Screen title="Online visit" back={`/visits/${id}`}>
      {wait.data && <p className="m-0 text-sm text-muted">With {doctor} · <span className="font-mono">{wait.data.time.slice(0, 5)}</span></p>}
      {wait.isError && <ErrorCard title="We could not open the waiting room." body={wait.error.message} />}
      {joined && call ? (
        <InCall call={call} withCamera={cam && call.video} onLeave={() => { void calls.end(call.id); setLeft(true); void qc.invalidateQueries({ queryKey: ['online-wait', id] }) }} />
      ) : wait.data && (
        <>
          <section className="relative flex aspect-[4/5] flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-indigo-deep text-white">
            <Adire color="#2F3C99" opacity={0.5} />
            <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-peach font-display text-3xl font-bold text-amber-ink">{me.firstName[0]}{me.lastName[0]}</span>
            <span className="relative text-sm text-soft">{cam ? 'Camera will be on' : 'Camera off · you can still talk'}</span>
            <div className="absolute bottom-5 flex gap-4"><Round on={cam} label={cam ? 'Join with camera off' : 'Join with camera on'} onClick={() => setCam(!cam)} path={CAM} /></div>
          </section>
          {call ? (
            <>
              <p role="status" className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">{doctor} is ready for you.</p>
              <button type="button" onClick={() => setJoined(true)} className="h-14 rounded-2xl bg-indigo font-semibold text-white">Join the visit</button>
            </>
          ) : (
            <p role="status" aria-live="polite" className="m-0 rounded-2xl bg-white px-4 py-3 text-[15px]">You are in the waiting room. {doctor} will let you in. Keep this screen open.</p>
          )}
          <p className="m-0 text-center text-[13px] text-muted">Voice uses less data than video.</p>
        </>
      )}
    </Screen>
  )
}

export default OnlineVisitLive

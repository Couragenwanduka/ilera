import { Audio, useCall, Video, type Remote } from '@ilera/call'
import { Adire, ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import Icon from '@/components/icons'
import { btn } from '@/components/styles'
import { Avatar, Panel } from '@/components/ui'
import { useStaff } from '@/lib/session'
import { AVATAR_OF, CALL_LINE, MESSAGES_HOME } from '@/modules/messages'
import { useCallInfo, useEndCall } from '../hooks/use-calls'
import type { CallInfo } from '../types'
import { initials } from '@/lib/format'
import { callsApi } from '../api'
import CallSide from './call-side'

const ADIRE = { Doctor: '#2B3690', Nurse: '#14504A', Pharmacist: '#4E2346', Admin: '#23263E', Lab: '#433D1C', Crew: '#2C3A52' } as const
const round = (on: boolean) => `flex h-12 w-12 items-center justify-center rounded-full ${on ? 'bg-white text-accent' : 'bg-white/15 text-white'}`

const useClock = (from: string | null) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t) }, [])
  if (!from) return null
  const s = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const Tile = ({ r, fallbackName }: { r: Remote | undefined; fallbackName: string }) => {
  const track = r?.screen ?? r?.video
  if (track) return <Video track={track} className={`h-full w-full ${r?.screen ? 'object-contain' : 'object-cover'}`} />
  return (
    <div className="flex flex-col items-center gap-3">
      <span className="rounded-full ring-4 ring-white/20"><Avatar ini={initials(r?.name ?? fallbackName)} kind="doctor" size={104} /></span>
      <p className="text-white/85">{r ? (r.micOff ? `${r.name} · microphone off` : r.name) : 'Waiting for them to join…'}</p>
    </div>
  )
}

/** The call itself: our microphone and camera out, theirs in. Mounted only while the call is open. */
const Stage = ({ call, onHangUp }: { call: CallInfo; onHangUp: () => void }) => {
  const confirm = useConfirm()
  const role = useStaff()?.role ?? 'Doctor'
  const c = useCall({ getPass: () => callsApi.callPass(call.id), startWithCamera: call.video })
  const clock = useClock(call.answeredAt)
  const them = c.remotes[0]
  const name = call.with?.name ?? 'them'

  return (
    <section aria-label="Call" className="relative flex min-h-[560px] flex-col overflow-hidden rounded-3xl bg-accent-deep text-white">
      {!(them?.video || them?.screen) && <Adire color={ADIRE[role]} opacity={0.5} />}
      {c.remotes.length > 1 ? (
        // Three or four people: one tile each.
        <div className="absolute inset-0 grid grid-cols-2 gap-1 p-1 pt-20 pb-36">
          {c.remotes.map((r) => <div key={r.peerId} className="flex items-center justify-center overflow-hidden rounded-2xl bg-black/20"><Tile r={r} fallbackName={r.name} /></div>)}
        </div>
      ) : <div className="absolute inset-0 flex items-center justify-center"><Tile r={them} fallbackName={name} /></div>}
      {c.remotes.map((r) => r.audio && <Audio key={r.peerId} track={r.audio} />)}
      <header className="relative flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-black/40 to-transparent p-5">
        <div><p className="font-display text-2xl font-bold">{c.remotes.length > 1 ? c.remotes.map((r) => r.name).join(', ') : name}</p><p className="text-[13px] text-white/80">{call.with?.sub} · private · not recorded</p></div>
        <p className="rounded-full bg-black/30 px-3 py-1 text-sm" aria-live="polite">
          {call.status === 'RINGING' ? 'Ringing…' : c.state === 'connecting' ? 'Connecting…' : c.state === 'dropped' ? 'Connection lost' : <><span className="font-mono">{clock}</span> · {c.sharing ? 'You are sharing your screen' : c.camOn ? 'Video' : 'Voice'}</>}
        </p>
      </header>
      {c.local && <div className="absolute top-24 right-5 h-28 w-40 overflow-hidden rounded-2xl border-2 border-white/30 bg-black/40"><Video track={c.local} mirror className="h-full w-full object-cover" /></div>}
      <div className="relative mt-auto flex flex-col items-center gap-3 bg-gradient-to-t from-black/50 to-transparent p-5">
        {c.problem && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3 py-2 text-sm text-[#6B300A]"><span className="font-bold">! </span>{c.problem}</p>}
        {c.state === 'dropped' && <button type="button" className="h-11 rounded-full bg-white px-5 font-semibold text-accent" onClick={c.retry}>Connect again</button>}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" aria-pressed={c.micOn} aria-label={c.micOn ? 'Turn microphone off' : 'Turn microphone on'} className={round(c.micOn)} onClick={() => c.setMic(!c.micOn)}><Icon name={c.micOn ? 'mic' : 'micOff'} /></button>
          {c.canVideo && <>
            <button type="button" aria-pressed={c.camOn} aria-label={c.camOn ? 'Turn camera off' : 'Turn camera on'} className={round(c.camOn)} onClick={() => c.setCam(!c.camOn)}><Icon name={c.camOn ? 'cam' : 'camOff'} /></button>
            <button type="button" aria-pressed={c.sharing} aria-label={c.sharing ? 'Stop sharing your screen' : 'Share your screen'} className={round(c.sharing)} onClick={() => c.setShare(!c.sharing)}><Icon name="share" /></button>
          </>}
          <button type="button" className="h-12 rounded-full bg-alarm px-6 font-semibold" onClick={async () => {
            if (call.status === 'RINGING' || await confirm({ title: 'End the call?', body: `The call ends for you and ${name}.`, yes: 'End call', tone: 'alarm' })) { c.leave(); onHangUp() }
          }}>{call.status === 'RINGING' ? 'Cancel' : 'End call'}</button>
        </div>
        {c.canVideo && c.camOn && <p className="text-xs text-white/70">Weak signal? Turn the camera off. Voice keeps working.</p>}
      </div>
    </section>
  )
}

// A live staff call or online visit, by id. It ends for both people when either hangs up.
const CallLive = () => {
  const { callId } = useParams()
  const role = useStaff()?.role ?? 'Doctor'
  const info = useCallInfo(callId!)
  const end = useEndCall()
  if (info.isPending) return <Loading label="Opening the call" />
  if (info.isError) return <ErrorCard title="We could not open this call." body={info.error.message} />
  const call = info.data
  const back = call.appointmentId ? '/online' : MESSAGES_HOME[role]
  const open = call.status === 'RINGING' || call.status === 'LIVE'
  // The person being called answers from the banner; until then there is nothing to join.
  if (call.status === 'RINGING' && !call.startedByMe) {
    return <Panel label="Incoming call"><p className="text-[15px]">{call.with?.name} is calling. Answer from the banner at the top.</p><Link to={back} className={btn.secondary}>Back</Link></Panel>
  }
  if (open) return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <Stage key={call.id} call={call} onHangUp={() => end.mutate(call.id)} />
      {call.status === 'LIVE' && <CallSide call={call} />}
    </div>
  )
  const secs = call.answeredAt && call.endedAt ? Math.round((new Date(call.endedAt).getTime() - new Date(call.answeredAt).getTime()) / 1000) : null
  return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
    <Panel label="Call ended" className="self-start">
      <div className="flex items-center gap-3">
        <Avatar ini={initials(call.with?.name ?? '?')} kind={AVATAR_OF[call.with?.role ?? 'DOCTOR']} size={48} />
        <div>
          <h1 className="font-display text-2xl font-bold">{CALL_LINE[call.status](call.startedByMe, call.video)}{call.status === 'ENDED' ? ' ended' : ''}</h1>
          <p className="sub text-[15px]">{call.with?.name}{secs != null ? ` · ${Math.floor(secs / 60)} min ${secs % 60} s` : ''}</p>
        </div>
      </div>
      <p className="text-sm">The call was not recorded. Write anything agreed in the call note.</p>
      <Link to={back} className={btn.primary}>{call.appointmentId ? 'Back to online visits' : 'Back to messages'}</Link>
    </Panel>
    {call.answeredAt && <CallSide call={call} />}
    </div>
  )
}

export default CallLive

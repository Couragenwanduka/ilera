import { useNavigate } from 'react-router'
import Icon from '@/components/icons'
import { Avatar } from '@/components/ui'
import { isLive } from '@/lib/config'
import { useStaff } from '@/lib/session'
import { AVATAR_OF, MESSAGES_HOME } from '@/modules/messages'
import { useAnswerCall, useEndCall, useIncomingCalls } from '../hooks/use-calls'
import { initials } from '@/lib/format'

// A ringing call, shown on every screen of the staff app until it is answered or stops.
const IncomingCall = () => {
  const navigate = useNavigate()
  const role = useStaff()?.role
  const on = isLive && !!role && role !== 'Admin' && role !== 'Crew'
  const incoming = useIncomingCalls(on)
  const answer = useAnswerCall()
  const decline = useEndCall()
  const call = incoming.data?.[0]
  if (!on || !call) return null
  return (
    <div role="alertdialog" aria-label={`Call from ${call.with?.name}`} className="sticky top-3 z-30 flex flex-wrap items-center gap-3 rounded-2xl bg-accent-deep p-3 pl-4 text-white shadow-lg">
      <span className="animate-pulse rounded-full motion-reduce:animate-none"><Avatar ini={initials(call.with?.name ?? '?')} kind={AVATAR_OF[call.with?.role ?? 'DOCTOR']} size={40} /></span>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{call.guest ? `${call.with?.name} asks you into a call` : `${call.with?.name} is calling`}</span>
        <span className="text-[13px] text-white/75">{call.video ? 'Video call' : 'Voice call'} · {call.with?.sub}</span>
      </span>
      <button type="button" disabled={answer.isPending} className="flex h-11 items-center gap-2 rounded-xl bg-[#2E8B57] px-4 font-semibold"
        onClick={() => answer.mutate(call.id, { onSuccess: (c) => navigate(`${MESSAGES_HOME[role!]}/call/${c.id}`) })}>
        <Icon name={call.video ? 'cam' : 'phone'} size={18} />Answer
      </button>
      <button type="button" disabled={decline.isPending} className="h-11 rounded-xl bg-alarm px-4 font-semibold" onClick={() => decline.mutate(call.id)}>Decline</button>
      {answer.isError && <p role="alert" className="w-full text-sm"><span className="font-bold">! </span>{answer.error.message}</p>}
    </div>
  )
}

export default IncomingCall

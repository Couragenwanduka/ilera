import { ErrorCard, Loading } from '@ilera/ui'
import { useNavigate } from 'react-router'
import { btn } from '@/components/styles'
import { Avatar, Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { initials } from '@/lib/format'
import { useLetIn, useOnlineToday } from '@/modules/calls'

// Today's visits, with who is in the online waiting room. The call starts only when the doctor lets them in.
const OnlineLive = () => {
  const navigate = useNavigate()
  const today = useOnlineToday()
  const letIn = useLetIn()
  if (today.isPending) return <Loading label="Loading today's visits" />
  if (today.isError) return <ErrorCard title="We could not load today's visits." body={today.error.message} />
  const visits = today.data
  const waiting = visits.filter((v) => v.waiting && !v.call).length

  return (
    <>
      <PageHead kicker={`Today · ${visits.length} booked · ${waiting} in the waiting room`} title="Online visits" />
      <Panel label="Today's visits">
        <Title>Today</Title>
        {visits.length === 0 && <p className="sub text-sm">No visits booked today.</p>}
        <ul className="flex flex-col">
          {visits.map((v) => (
            <li key={v.appointmentId} className="flex flex-wrap items-center gap-4 border-t border-line py-4 first:border-t-0 first:pt-0">
              <span className="w-14 font-mono text-[15px]">{v.time.slice(0, 5)}</span>
              <Avatar ini={initials(v.patient?.name ?? '?')} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 font-semibold">{v.patient?.name}
                  {v.call ? <Pill tone="indigo">In the call</Pill> : v.waiting ? <Pill tone="safe">In the waiting room</Pill> : v.status === 'COMPLETED' ? <Pill>Seen</Pill> : <Pill>Not joined</Pill>}
                </span>
                {v.reason && <span className="sub text-sm">{v.reason}</span>}
              </span>
              {v.call ? (
                <button type="button" className={btn.primary} onClick={() => navigate(`/messages/call/${v.call!.id}`)}>Back to the call</button>
              ) : v.waiting ? (
                <span className="flex gap-2">
                  <button type="button" className={btn.primary} disabled={letIn.isPending} onClick={() => letIn.mutate({ appointmentId: v.appointmentId, video: true }, { onSuccess: (c) => navigate(`/messages/call/${c.id}`) })}>Let in · video</button>
                  <button type="button" className={btn.secondary} disabled={letIn.isPending} onClick={() => letIn.mutate({ appointmentId: v.appointmentId, video: false }, { onSuccess: (c) => navigate(`/messages/call/${c.id}`) })}>Voice only</button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        {letIn.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{letIn.error.message}</p>}
      </Panel>
      <Note>Patients wait in the waiting room until you let them in. Voice only uses much less data on a weak signal.</Note>
    </>
  )
}

export default OnlineLive

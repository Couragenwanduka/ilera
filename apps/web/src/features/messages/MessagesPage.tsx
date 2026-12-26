import { ErrorCard, Loading } from '@ilera/ui'
import { Link, useNavigate } from 'react-router'
import Screen from '../../components/Screen'
import { API_MODE } from '../../lib/config'
import { lagosDayTime } from '../../lib/time'
import { useConversations, useMessageContacts, useOpenWith } from './queries'

export const NotUrgent = () => (
  <p className="m-0 rounded-2xl bg-amber px-4 py-3 text-sm text-amber-ink">
    <span aria-hidden="true" className="font-bold">! </span>Not for emergencies. Your doctor may take a day to reply. If it is urgent, <Link to="/ambulance" className="font-semibold text-amber-ink">ask for an ambulance</Link> or call 112.
  </p>
)

const Live = () => {
  const navigate = useNavigate()
  const list = useConversations()
  const contacts = useMessageContacts()
  const open = useOpenWith()
  const talking = new Set((list.data ?? []).map((c) => c.with?.id))
  const fresh = (contacts.data ?? []).filter((c) => !talking.has(c.id))

  return (
    <>
      <NotUrgent />
      {list.isPending && <Loading label="Loading your messages" />}
      {list.isError && <ErrorCard title="We could not load your messages." body={list.error.message} />}
      {list.data && list.data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.data.filter((c) => c.with).map((c) => (
            <li key={c.id}>
              <Link to={`/messages/${c.id}`} className="flex items-center gap-3 rounded-3xl bg-white p-4 text-ink no-underline">
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="flex justify-between gap-2"><span className="text-[15px] font-semibold">{c.with!.name}</span>{c.last && <span className="font-mono text-xs text-muted">{lagosDayTime(c.last.at)}</span>}</span>
                  <span className="line-clamp-1 text-sm text-muted">{c.last ? `${c.last.mine ? 'You: ' : ''}${c.last.text}` : c.with!.sub}</span>
                </span>
                {c.unread > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-indigo px-1.5 text-xs font-bold text-white">{c.unread}<span className="sr-only"> new</span></span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {fresh.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-sm font-semibold text-muted">Message a doctor you have booked with</h2>
          {fresh.map((d) => (
            <button key={d.id} type="button" disabled={open.isPending} onClick={() => open.mutate(d.id, { onSuccess: (c) => navigate(`/messages/${c.id}`) })}
              className="flex items-center justify-between rounded-3xl bg-white p-4 text-left text-ink">
              <span className="flex flex-col"><span className="text-[15px] font-semibold">{d.name}</span><span className="text-[13px] text-muted">{d.sub}</span></span>
              <span aria-hidden="true" className="text-xl">›</span>
            </button>
          ))}
        </section>
      )}
      {open.isError && <ErrorCard title="We could not open that conversation." body={open.error.message} />}
      {list.isSuccess && contacts.isSuccess && list.data.length === 0 && fresh.length === 0 && (
        <p className="m-0 rounded-3xl bg-white p-5 text-[15px]">Once you book a visit, you can message that doctor here.</p>
      )}
    </>
  )
}

// Messages with your doctors. Live only: the demo has no doctors to write to.
const MessagesPage = () => (
  <Screen title="Messages" back="/me">
    {API_MODE === 'live' ? <Live /> : <p className="m-0 rounded-3xl bg-white p-5 text-[15px]">Messages with your doctor work when the app is connected to the hospital.</p>}
  </Screen>
)

export default MessagesPage

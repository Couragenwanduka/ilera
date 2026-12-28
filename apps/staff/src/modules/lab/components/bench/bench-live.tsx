import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { useCollectSample, useLabTests, useOrders, useSendResult } from '../../hooks/use-lab'
import BenchView from './bench-view'
import SentLive from './sent-live'

const TABS = [['open', 'Open orders'], ['sent', 'Sent · last 3 days']] as const

const BenchLive = () => {
  const orders = useOrders()
  const tests = useLabTests()
  const collect = useCollectSample()
  const send = useSendResult()
  const [tab, setTab] = useState<'open' | 'sent'>('open')

  if (orders.isPending || tests.isPending) return <Loading label="Loading the bench" />
  if (orders.isError) return <ErrorCard title="We could not load the lab orders." body={orders.error.message} />
  if (tests.isError) return <ErrorCard title="We could not load the list of tests." body={tests.error.message} />

  return (
    <>
      <div role="tablist" aria-label="Bench" className="flex gap-1 self-start rounded-xl bg-white p-1">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`h-9 rounded-lg px-3.5 text-sm font-semibold ${tab === k ? 'bg-ink text-white' : 'sub'}`}>{label}</button>
        ))}
      </div>
      {tab === 'sent' ? <SentLive /> : (
    <BenchView orders={orders.data} tests={tests.data} collecting={collect.isPending} sending={send.isPending}
      error={collect.error ?? send.error}
      onCollect={(id) => collect.mutate(id)}
      onSend={(id, report, done) => send.mutate({ id, report }, { onSuccess: done })}
      reset={() => { collect.reset(); send.reset() }} />
      )}
    </>
  )
}

export default BenchLive

import { ErrorCard, Loading } from '@ilera/ui'
import { useCollectSample, useLabTests, useOrders, useSendResult } from '../../hooks/use-lab'
import BenchView from './bench-view'

const BenchLive = () => {
  const orders = useOrders()
  const tests = useLabTests()
  const collect = useCollectSample()
  const send = useSendResult()

  if (orders.isPending || tests.isPending) return <Loading label="Loading the bench" />
  if (orders.isError) return <ErrorCard title="We could not load the lab orders." body={orders.error.message} />
  if (tests.isError) return <ErrorCard title="We could not load the list of tests." body={tests.error.message} />

  return (
    <BenchView orders={orders.data} tests={tests.data} collecting={collect.isPending} sending={send.isPending}
      error={collect.error ?? send.error}
      onCollect={(id) => collect.mutate(id)}
      onSend={(id, report, done) => send.mutate({ id, report }, { onSuccess: done })}
      reset={() => { collect.reset(); send.reset() }} />
  )
}

export default BenchLive

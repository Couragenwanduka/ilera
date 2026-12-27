import { ErrorCard, Loading } from '@ilera/ui'
import { Link, useParams } from 'react-router'
import Screen from '@/components/screen'
import { lagosDayTime } from '@/lib/time'
import { useSession } from '@/modules/auth'
import { useMyResults } from '../../hooks/use-health'
import { FLAG } from '../../lib/flags'

const ResultLive = () => {
  const { id } = useParams()
  const me = useSession()!.me
  const results = useMyResults(me.id)
  if (results.isPending) return <Screen title="Results" back="/results"><Loading label="Loading the result" /></Screen>
  if (results.isError) return <Screen title="Results" back="/results"><ErrorCard title="We could not load this result." body={results.error.message} /></Screen>
  const r = results.data.find((x) => x.id === id)
  if (!r) return <Screen title="Results" back="/results"><ErrorCard title="We could not find that result." /></Screen>

  return (
    <Screen title="Results" back="/results">
      <p className="m-0 text-sm text-muted">{r.kind} · {lagosDayTime(r.reportedAt)} · <span className="font-mono">{r.reference}</span></p>
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-5">
        <h2 className="m-0 font-display text-2xl font-bold">{r.testName}</h2>
        {r.values.map((v) => (
          <div key={v.label} className="flex items-end justify-between gap-3 border-t border-mist pt-3">
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{v.label}</span>
              <span className="text-[13px] text-muted">{v.range ? `Usual: ${v.range} · ` : ''}{FLAG[v.flag][0]}</span>
            </span>
            <span className="flex items-baseline gap-1">
              <span className={`font-mono text-2xl ${FLAG[v.flag][1]}`}>{v.value}</span>
              {v.unit && <span className="text-xs text-muted">{v.unit}</span>}
            </span>
          </div>
        ))}
      </section>

      {r.message && (
        <section className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
          <span className="text-[13px] text-soft">{r.signedBy ?? 'Your doctor'} says</span>
          <span className="text-[15px] leading-relaxed">{r.message}</span>
        </section>
      )}

      <Link to="/messages" className="mt-auto flex h-[52px] items-center justify-center rounded-2xl bg-indigo font-semibold text-white no-underline">Ask your doctor about it</Link>
    </Screen>
  )
}

export default ResultLive

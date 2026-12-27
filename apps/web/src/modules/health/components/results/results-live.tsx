import { ErrorCard, Loading } from '@ilera/ui'
import { Link } from 'react-router'
import EmptyState from '@/components/empty-state'
import { EmptyArt, primaryCls } from '@/components/empty-art'
import Screen from '@/components/screen'
import { lagosDayTime } from '@/lib/time'
import { useSession } from '@/modules/auth'
import { useMyResults } from '../../hooks/use-health'

// Results the doctor has signed, each with their note in plain words.
const ResultsLive = () => {
  const me = useSession()!.me
  const results = useMyResults(me.id)
  if (results.isPending) return <Screen title="Results" back="/"><Loading label="Loading your results" /></Screen>
  if (results.isError) return <Screen title="Results" back="/"><ErrorCard title="We could not load your results." body={results.error.message} /></Screen>
  if (results.data.length === 0) return (
    <Screen title="Results" back="/" tabs>
      <EmptyState art={EmptyArt.results} title="No results yet" body="Test results appear here once your doctor has read them and written you a note.">
        <Link to="/" className={primaryCls}>Back to home</Link>
      </EmptyState>
    </Screen>
  )
  return (
    <Screen title="Results" back="/">
      <p className="m-0 text-sm text-muted">Each result comes with a note from your doctor, in plain words.</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {results.data.map((r) => {
          const flagged = r.values.some((v) => v.flag !== 'NORMAL')
          return (
            <li key={r.id}>
              <Link to={`/results/${r.id}`} className="flex items-center gap-3 rounded-3xl bg-white p-4 text-ink no-underline">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold">{r.testName}</span>
                  <span className="text-[13px] text-muted">{lagosDayTime(r.signedAt ?? r.reportedAt)}{r.signedBy ? ` · ${r.signedBy}` : ''}</span>
                </span>
                {flagged && <span className="rounded-full bg-amber px-2.5 py-1 text-xs font-semibold text-amber-ink">Read the note</span>}
                <span aria-hidden="true" className="text-xl">›</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Screen>
  )
}

export default ResultsLive

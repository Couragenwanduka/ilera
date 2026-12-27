import { Link } from 'react-router'
import EmptyState from '@/components/empty-state'
import { EmptyArt, primaryCls } from '@/components/empty-art'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import ResultsLive from './results-live'
import { useDemo } from '@/lib/demo/store'
import { RESULTS } from '@/lib/demo/world'
import { VERDICT } from '../../lib/verdict'

const ResultsDemo = () => {
  const { freshAccount } = useDemo()
  if (freshAccount) return (
    <Screen title="Results" back="/" tabs>
      <EmptyState art={EmptyArt.results} title="No results yet" body="Test results from your doctor will appear here. We'll send an SMS when one is ready.">
        <Link to="/" className={primaryCls}>Back to home</Link>
      </EmptyState>
    </Screen>
  )
  return (
  <Screen title="Results" back="/">
    <p className="m-0 text-sm text-muted">Each result comes with a note from your doctor, in plain words.</p>
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {RESULTS.map((r) => (
        <li key={r.id}>
          <Link to={`/results/${r.id}`} className="flex items-center gap-3 rounded-3xl bg-white p-4 text-ink no-underline">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2 text-[15px] font-semibold">
                {r.title}
                {r.isNew && <span className="rounded-full bg-kola px-2 py-0.5 text-[11px] text-white">New</span>}
              </span>
              <span className="text-[13px] text-muted">{r.date} · {r.doctor}</span>
            </span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT[r.verdict]}`}>{r.verdictText}</span>
          </Link>
        </li>
      ))}
    </ul>
  </Screen>
  )
}

const ResultsPage = () => (API_MODE === 'live' ? <ResultsLive /> : <ResultsDemo />)

export default ResultsPage

import { useState } from 'react'
import { useParams } from 'react-router'
import { ErrorCard, useConfirm } from '@ilera/ui'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import ResultLive from './result-live'
import { RESULTS } from '@/lib/demo/world'
import { VERDICT } from '../../lib/verdict'

const ResultDemo = () => {
  const confirm = useConfirm()
  const { id } = useParams()
  const r = RESULTS.find((x) => x.id === id)
  const [saved, setSaved] = useState(false)
  const [asked, setAsked] = useState(false)
  if (!r) return <Screen title="Results" back="/results"><ErrorCard title="We could not find that result." /></Screen>

  return (
    <Screen title="Results" back="/results">
      <p className="m-0 text-sm text-muted">Blood test · {r.date}</p>
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-display text-2xl font-bold">{r.title}</h2>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT[r.verdict]}`}>{r.verdictText}</span>
        </div>
        {r.rows.map((row) => (
          <div key={row.name} className="flex items-end justify-between gap-3 border-t border-mist pt-3">
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{row.name}</span>
              <span className="text-[13px] text-muted">{row.healthy}{row.flag === 'ok' && ' · fine'}</span>
            </span>
            <span className="flex items-baseline gap-1">
              <span className={`font-mono text-2xl ${row.flag === 'ok' ? 'text-ink' : 'text-amber-ink'}`}>{row.value}</span>
              <span className="text-xs text-muted">{row.unit}</span>
              {row.flag !== 'ok' && <span className="sr-only">({row.flag})</span>}
            </span>
          </div>
        ))}
      </section>

      <section className="flex gap-3 rounded-3xl bg-indigo p-5 text-white">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-peach text-[13px] font-bold text-amber-ink">AO</span>
        <span className="flex flex-col gap-1">
          <span className="text-[13px] text-soft">{r.doctor} says</span>
          <span className="text-[15px] leading-relaxed">{r.note}</span>
        </span>
      </section>

      {asked && <p role="status" className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">Sent. {r.doctor} usually replies within a day.</p>}
      <div className="mt-auto grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setSaved(true)} className="h-[52px] rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">{saved ? '✓ Saved' : 'Save'}</button>
        <button type="button" onClick={async () => { if (await confirm({ title: `Ask ${r.doctor}?`, body: 'Your question goes to the doctor.', yes: 'Ask' })) { setAsked(true) } }} disabled={asked} className="h-[52px] rounded-2xl bg-indigo font-semibold text-white disabled:opacity-60">Ask {r.doctor}</button>
      </div>
    </Screen>
  )
}

const ResultPage = () => (API_MODE === 'live' ? <ResultLive /> : <ResultDemo />)

export default ResultPage

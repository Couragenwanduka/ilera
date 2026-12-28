import { ErrorCard, Loading } from '@ilera/ui'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { useModels, useRebuildResearch, useRunModels } from '../../hooks/use-models'
import type { MlStatus, ModelReport } from '../../types'
import { lagosTime, shortDate } from '@/lib/format'

// What the model service has loaded for one trained model. Only shown on that model's card.
const Service = ({ ml, which }: { ml: MlStatus; which: 'missed' | 'deterioration' }) => {
  if (ml.state === 'OFF') return <Note>The model service is not set up on this server (ML_URL and ML_SECRET), so this model is not asked.</Note>
  if (ml.state === 'DOWN') return <Note tone="kola">The model service is not answering. Staff screens carry on as usual.</Note>
  const m = ml[which]
  if (!m) return <Note>The model service is running but this model has not been trained yet.</Note>
  const x = m.metrics
  const test = which === 'missed'
    ? (x.brier != null && x.ruleBrier != null ? ` On its test bookings: Brier ${x.brier.toFixed(3)}, against ${x.ruleBrier.toFixed(3)} for the rule (lower is better).` : '')
    : (x.auc != null ? ` On its test readings: AUC ${x.auc.toFixed(2)}${x.news2Auc != null ? `, against ${x.news2Auc.toFixed(2)} for NEWS2` : ''} (higher is better)${x.testAdmitted != null && x.testAdmitted < 30 ? `, from only ${x.testAdmitted} admitted readings, too few to mean much` : ''}.` : '')
  if (m.data === 'synthetic' || m.data === 'synthea') {
    const what = m.data === 'synthea' ? 'made-up patients from Synthea' : 'made-up bookings'
    return <Note tone="kola">Version {m.version} is loaded. It was trained on {what} to test the setup, so its numbers say nothing about real patients.{test}</Note>
  }
  return <Note tone="safe">Version {m.version} is loaded, trained on the de-identified copy.{test}</Note>
}

const TRAINED: Record<string, 'missed' | 'deterioration'> = { 'missed-ml': 'missed', 'deterioration-ml': 'deterioration' }

const Card = ({ r, ml }: { r: ModelReport; ml: MlStatus }) => (
  <Panel label={r.card.name}>
    <Title right={<span className="flex gap-2"><Pill tone="muted">{r.card.kind}</Pill><Pill tone={r.card.mode === 'LIVE' ? 'indigo' : 'kola'}>{r.card.mode === 'LIVE' ? 'Staff see it' : 'Shadow, staff do not see it'}</Pill></span>}>
      {r.card.name}
    </Title>
    <p className="text-sm">{r.card.what}</p>
    {TRAINED[r.card.model] && <div className="mt-3"><Service ml={ml} which={TRAINED[r.card.model]} /></div>}
    <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
      <dt className="sub">Checked against</dt>
      <dd>{r.card.measuredBy}</dd>
      <dt className="sub">Logged so far</dt>
      <dd className="font-mono">{r.logged} guesses, {r.measured} with an outcome</dd>
      {r.lines.map((l) => (
        <div key={l.label} className="contents">
          <dt className="sub">{l.label}</dt>
          <dd>{l.value}</dd>
        </div>
      ))}
    </dl>
    {r.measured === 0 && <p className="sub mt-3 text-sm">No outcomes yet. They come in as bookings end, nights pass and weeks close.</p>}
    <p className="sub mt-3 text-xs"><span className="font-semibold">Limits:</span> {r.card.limits}{r.card.version === '*' ? '' : ` Version ${r.card.version}.`}</p>
  </Panel>
)

// Every model or rule that guesses something, how it has done so far, and the de-identified copy
// that training will read. Real data from the prediction log.
const ModelsLive = () => {
  const m = useModels()
  const run = useRunModels()
  const rebuild = useRebuildResearch()

  if (m.isPending) return <Loading label="Loading the models" />
  if (m.isError) return <ErrorCard title="We could not load the models." body={m.error.message} />
  const b = m.data.research

  return (
    <>
      <PageHead
        kicker="Every guess the system makes, checked against what happened"
        title="Models"
        right={<button type="button" className={btn.small} disabled={run.isPending} onClick={() => run.mutate(undefined)}>{run.isPending ? 'Logging…' : 'Log and check now'}</button>}
      />
      {run.isSuccess && <Note tone="safe">Logged {run.data.logged} new guesses and filled in {run.data.outcomes} outcomes. It also runs on its own every hour.</Note>}
      {run.isError && <Note tone="alarm">{run.error.message}</Note>}
      <div className="grid gap-4">
        {m.data.models.map((r) => <Card key={r.card.model} r={r} ml={m.data.ml} />)}
        <Panel label="De-identified copy">
          <Title right={<button type="button" className={btn.small} disabled={rebuild.isPending} onClick={() => rebuild.mutate(undefined)}>{rebuild.isPending ? 'Rebuilding…' : 'Rebuild now'}</button>}>
            De-identified copy for training
          </Title>
          <p className="text-sm">
            Only patients who said yes to model training. No names, phone numbers, addresses, hospital numbers or notes.
            Ages in 5-year bands, and every date of a patient moved by the same few weeks. If too few patients share an age band and
            gender, theirs are made coarser, and anyone still too rare is left out. Rebuilt in full every night at 02:30, so anyone
            who says no is gone by the next morning.
          </p>
          {b ? (
            <p className="mt-3 text-sm">
              Last built {shortDate(b.builtAt.slice(0, 10))} at {lagosTime(b.builtAt)}: <span className="font-mono">{b.patients}</span> patients
              (<span className="font-mono">{b.leftOut}</span> left out, no yes), <span className="font-mono">{b.appointments}</span> bookings,{' '}
              <span className="font-mono">{b.readings}</span> vitals readings, <span className="font-mono">{b.stays}</span> ward stays.
              {b.minGroup != null && <> Groups of at least <span className="font-mono">{b.minGroup}</span>: <span className="font-mono">{b.widened}</span> made coarser, <span className="font-mono">{b.tooRare}</span> left out as too rare.</>}
            </p>
          ) : <p className="sub mt-3 text-sm">Not built yet.</p>}
          {rebuild.isError && <Note tone="alarm">{rebuild.error.message}</Note>}
          <p className="sub mt-3 text-xs">The small-group check covers age and gender only. A rare ward or specialty can still narrow someone down.</p>
        </Panel>
      </div>
    </>
  )
}

export default ModelsLive

import { ErrorCard, Loading } from '@ilera/ui'
import { btn } from '../../../components/styles'
import { Note, PageHead, Panel, Pill, Title } from '../../../components/ui'
import { lagosTime, shortDate, useModels, useRebuildResearch, useRunModels, type MlStatus, type ModelReport } from '../../../lib/api'

// What the model service has loaded. Only shown on the trained model's card.
const Service = ({ ml }: { ml: MlStatus }) => {
  if (ml.state === 'OFF') return <Note>The model service is not set up on this server (ML_URL and ML_SECRET), so the trained model is not asked.</Note>
  if (ml.state === 'DOWN') return <Note tone="kola">The model service is not answering. The counting rule carries on as usual.</Note>
  if (ml.state === 'NO_MODEL') return <Note>The model service is running but no model has been trained yet.</Note>
  const test = ml.brier != null && ml.ruleBrier != null
    ? ` On its test bookings: Brier ${ml.brier.toFixed(3)}, against ${ml.ruleBrier.toFixed(3)} for the rule (lower is better).`
    : ''
  return ml.data === 'synthetic'
    ? <Note tone="kola">Version {ml.version} is loaded. It was trained on made-up bookings to test the setup, so its numbers say nothing about real patients.{test}</Note>
    : <Note tone="safe">Version {ml.version} is loaded, trained on the de-identified copy.{test}</Note>
}

const Card = ({ r, ml }: { r: ModelReport; ml?: MlStatus }) => (
  <Panel label={r.card.name}>
    <Title right={<span className="flex gap-2"><Pill tone="muted">{r.card.kind}</Pill><Pill tone={r.card.mode === 'LIVE' ? 'indigo' : 'kola'}>{r.card.mode === 'LIVE' ? 'Staff see it' : 'Shadow, staff do not see it'}</Pill></span>}>
      {r.card.name}
    </Title>
    <p className="text-sm">{r.card.what}</p>
    {ml && <div className="mt-3"><Service ml={ml} /></div>}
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
        {m.data.models.map((r) => <Card key={r.card.model} r={r} ml={r.card.model === 'missed-ml' ? m.data.ml : undefined} />)}
        <Panel label="De-identified copy">
          <Title right={<button type="button" className={btn.small} disabled={rebuild.isPending} onClick={() => rebuild.mutate(undefined)}>{rebuild.isPending ? 'Rebuilding…' : 'Rebuild now'}</button>}>
            De-identified copy for training
          </Title>
          <p className="text-sm">
            Only patients who said yes to model training. No names, phone numbers, addresses, hospital numbers or notes.
            Ages in 5-year bands, and every date of a patient moved by the same few weeks. Rebuilt in full each time, so anyone who
            says no is gone after the next rebuild.
          </p>
          {b ? (
            <p className="mt-3 text-sm">
              Last built {shortDate(b.builtAt.slice(0, 10))} at {lagosTime(b.builtAt)}: <span className="font-mono">{b.patients}</span> patients
              (<span className="font-mono">{b.leftOut}</span> left out, no yes), <span className="font-mono">{b.appointments}</span> bookings,{' '}
              <span className="font-mono">{b.readings}</span> vitals readings, <span className="font-mono">{b.stays}</span> ward stays.
            </p>
          ) : <p className="sub mt-3 text-sm">Not built yet.</p>}
          {rebuild.isError && <Note tone="alarm">{rebuild.error.message}</Note>}
          <p className="sub mt-3 text-xs">Not done yet: a check for rare details that could still point to one person, and a separate database login for training.</p>
        </Panel>
      </div>
    </>
  )
}

export default ModelsLive

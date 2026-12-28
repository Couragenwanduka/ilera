import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Screen from '@/components/screen'
import { lagosDayTime } from '@/lib/time'
import { useAskSurgeon, useConsent, useConsents, useSignConsent } from '@/modules/health'

// Consent for the patient's own procedure, signed on their phone with the nurse beside them.
// The surgeon wrote what it says. English only until a checked translation exists.
const Form = ({ surgeryId }: { surgeryId: string }) => {
  const confirm = useConfirm()
  const consent = useConsent(surgeryId)
  const sign = useSignConsent()
  const ask = useAskSurgeon()
  const [ticks, setTicks] = useState({ a: false, b: false })
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')

  if (consent.isPending) return <Screen title="Consent" back="/"><Loading label="Loading the consent" /></Screen>
  if (consent.isError) return <Screen title="Consent" back="/"><ErrorCard title="We could not load this consent." body={consent.error.message} /></Screen>
  const c = consent.data
  const signed = !!c.signedAt
  const ok = ticks.a && ticks.b && c.nurseHereNow
  const parts = [['What happens', c.whatHappens], ['Why', c.why], ['The risks', c.risks], ['If you say no', c.ifNo]]

  return (
    <Screen title="Consent" back="/"
      footer={(
        <button type="button" disabled={!ok || signed || sign.isPending}
          onClick={async () => { if (await confirm({ title: 'Sign the consent?', body: 'You can still change your mind before the procedure: tell the nurse or the surgeon.', yes: 'Sign' })) sign.mutate(surgeryId) }}
          className={`h-14 w-full rounded-2xl text-base font-semibold ${signed ? 'border-[1.5px] border-indigo bg-mist text-indigo' : ok ? 'bg-indigo text-white' : 'bg-mist text-muted'}`}>
          {signed ? `✓ Signed ${lagosDayTime(c.signedAt!)}` : !c.nurseHereNow ? 'Ask the nurse to open this with you' : ok ? 'I agree, sign' : 'Tick both to sign'}
        </button>
      )}>
      <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
        <span className="text-[13px] text-muted">{lagosDayTime(c.startsAt)} · {c.theatre}{c.surgeon ? ` · ${c.surgeon}` : ''}</span>
        <span className="font-display text-2xl font-bold">{c.procedure}</span>
      </section>

      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {parts.map(([h, t], i) => (
          <li key={h} className="flex gap-3 rounded-3xl bg-white p-4">
            <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-mist text-[13px] font-bold text-indigo">{i + 1}</span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{h}</span>
              <span className="text-sm leading-relaxed text-muted">{t}</span>
            </span>
          </li>
        ))}
      </ol>

      {c.questions.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {c.questions.map((q) => (
            <li key={q.id} className="flex flex-col gap-1 rounded-2xl bg-white px-4 py-3 text-sm">
              <span><span className="font-semibold">You asked: </span>{q.text}</span>
              {q.answer
                ? <span><span className="font-semibold">{q.answeredBy ?? 'The surgeon'} answered: </span>{q.answer}</span>
                : <span className="text-muted">Not answered yet. You can wait for the answer, or ask the surgeon or nurse in person before you sign.</span>}
            </li>
          ))}
        </ul>
      )}
      {!signed && (asking ? (
        <div className="flex flex-col gap-2 rounded-3xl bg-white p-4">
          <textarea rows={3} aria-label="Your question" value={question} onChange={(e) => setQuestion(e.target.value)} className="rounded-2xl border-[1.5px] border-line p-3 text-base outline-none focus:border-indigo" />
          {ask.isError && <p role="alert" className="m-0 text-sm text-alarm">{ask.error.message}</p>}
          <button type="button" disabled={!question.trim() || ask.isPending} onClick={() => ask.mutate({ surgeryId, text: question }, { onSuccess: () => { setAsking(false); setQuestion('') } })} className="h-11 rounded-xl bg-indigo text-sm font-semibold text-white">Send to the surgeon</button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="h-12 rounded-2xl bg-transparent font-semibold text-indigo">Ask the surgeon a question</button>
      ))}

      {c.withNurse && !signed && <p className="m-0 text-sm text-muted">{c.withNurse} {c.nurseHereNow ? 'is with you.' : 'opened this earlier. Ask a nurse to open it again.'}</p>}
      {sign.isError && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{sign.error.message}</p>}

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={signed}>
        <legend className="sr-only">Before signing</legend>
        {([['a', 'I understood, and my questions were answered'], ['b', `${c.withNurse ?? 'A nurse'} is here with me`]] as const).map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 text-[15px]">
            <input type="checkbox" checked={signed || ticks[k]} onChange={() => setTicks({ ...ticks, [k]: !ticks[k] })} className="h-5 w-5 accent-indigo" />
            {label}
          </label>
        ))}
      </fieldset>
    </Screen>
  )
}

const List = () => {
  const consents = useConsents()
  return (
    <Screen title="Consents" back="/">
      {consents.isPending && <Loading label="Loading your consents" />}
      {consents.isError && <ErrorCard title="We could not load your consents." body={consents.error.message} />}
      {consents.data?.length === 0 && <p className="m-0 text-sm text-muted">Nothing to sign.</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {consents.data?.map((c) => (
          <li key={c.surgeryId}>
            <Link to={`/consents/${c.surgeryId}`} className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
              <span className="flex flex-col"><span className="text-[15px] font-semibold">{c.procedure}</span><span className="text-[13px] text-muted">{c.signedAt ? 'Signed' : 'To sign'} · {lagosDayTime(c.startsAt)}</span></span>
              <span aria-hidden="true" className="text-xl">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

const ConsentLive = () => {
  const { surgeryId } = useParams()
  return surgeryId ? <Form surgeryId={surgeryId} /> : <List />
}

export default ConsentLive

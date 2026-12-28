import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Note, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosDay, lagosTime } from '@/lib/format'
import { useAnswerQuestion, useConsentForm, useExplain, useNurseWith } from '../../hooks/use-theatre'
import type { ConsentQuestion, Explain } from '../../types'

const PARTS: Array<[keyof Explain, string, string]> = [
  ['whatHappens', 'What happens', 'In plain words, what you will do'],
  ['why', 'Why', 'Why this is the right thing for them now'],
  ['risks', 'The risks', 'The risks that matter, and how likely they are'],
  ['ifNo', 'If they say no', 'What happens if they choose not to have it'],
]

/** The patient's question, and the doctor's written answer. Both are kept as written. */
const Question = ({ q, surgeryId, canAnswer }: { q: ConsentQuestion; surgeryId: string; canAnswer: boolean }) => {
  const answer = useAnswerQuestion()
  const [text, setText] = useState('')
  return (
    <li className="flex flex-col gap-1.5 rounded-xl bg-desk p-3 text-sm">
      <p><span className="font-semibold">The patient asks: </span>{q.text} <span className="sub text-xs">· {lagosDay(q.askedAt)} {lagosTime(q.askedAt)}</span></p>
      {q.answer ? (
        <p><span className="font-semibold">Answer: </span>{q.answer} <span className="sub text-xs">· {q.answeredBy}{q.answeredAt ? `, ${lagosDay(q.answeredAt)}` : ''}</span></p>
      ) : canAnswer ? (
        <>
          <label className="flex flex-col gap-1 text-sm font-semibold">Your answer, in plain words
            <textarea rows={2} maxLength={600} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <p className="sub text-[13px]">The patient reads this before signing. It cannot be changed once sent; talk to them if it needs more.</p>
          {answer.isError && <Note tone="alarm">{answer.error.message} Your answer is still in the box.</Note>}
          <button type="button" className={`${btn.small} self-start`} disabled={!text.trim() || answer.isPending}
            onClick={() => answer.mutate({ id: surgeryId, questionId: q.id, text })}>Send the answer</button>
        </>
      ) : <p className="sub">Waiting for the surgeon to answer.</p>}
    </li>
  )
}

// The doctor writes what the patient reads before signing. The nurse opens the
// two-hour window to sign beside them. The patient signs on their own phone.
const ConsentCard = ({ surgeryId, role }: { surgeryId: string; role: 'DOCTOR' | 'NURSE' }) => {
  const confirm = useConfirm()
  const form = useConsentForm(surgeryId)
  const explain = useExplain()
  const withMe = useNurseWith()
  const [draft, setDraft] = useState<Explain | null>(null)
  if (form.isPending) return <Loading label="Loading the consent" />
  if (form.isError) return <ErrorCard title="We could not load the consent." body={form.error.message} />
  const c = form.data
  const written = !!(c.whatHappens && c.why && c.risks && c.ifNo)

  return (
    <Panel label="Consent">
      <Title right={c.signedAt ? <span className="text-sm font-semibold text-[#1E6B43]">✓ Signed {lagosDay(c.signedAt)} {lagosTime(c.signedAt)}</span> : undefined}>Consent</Title>
      {draft ? (
        <>
          {PARTS.map(([k, label, hint]) => (
            <label key={k} className="flex flex-col gap-1 text-sm font-semibold">{label}
              <textarea rows={3} maxLength={600} className={inputCls} placeholder={hint} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </label>
          ))}
          <p className="sub text-[13px]">English only. Plain words: the patient reads this on their phone.</p>
          {explain.isError && <Note tone="alarm">{explain.error.message}</Note>}
          <div className="flex gap-2">
            <button type="button" className={btn.primary} disabled={explain.isPending || PARTS.some(([k]) => !draft[k].trim())} onClick={() => explain.mutate({ id: surgeryId, ...draft }, { onSuccess: () => setDraft(null) })}>Save</button>
            <button type="button" className={btn.secondary} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          {written ? (
            <dl className="flex flex-col gap-2 text-sm">{PARTS.map(([k, label]) => <div key={k}><dt className="sub text-xs font-semibold">{label}</dt><dd>{c[k]}</dd></div>)}</dl>
          ) : <Note tone="kola">{role === 'DOCTOR' ? 'Write what the patient reads before they can sign.' : 'The surgeon has not written the consent yet.'}</Note>}
          {c.questions.length > 0 && <ul className="flex flex-col gap-2">{c.questions.map((q) => <Question key={q.id} q={q} surgeryId={surgeryId} canAnswer={role === 'DOCTOR'} />)}</ul>}
          {role === 'DOCTOR' && !c.signedAt && (
            <button type="button" className={`${btn.secondary} self-start`} onClick={() => setDraft({ whatHappens: c.whatHappens ?? '', why: c.why ?? '', risks: c.risks ?? '', ifNo: c.ifNo ?? '' })}>{written ? 'Change the wording' : 'Write the consent'}</button>
          )}
          {role === 'NURSE' && written && !c.signedAt && (
            c.nurseHereNow
              ? <Note tone="safe">You are with them{c.withNurse ? ` (${c.withNurse})` : ''}. They can sign on their phone now.</Note>
              : <button type="button" className={`${btn.primary} self-start`} disabled={withMe.isPending}
                  onClick={async () => { if (await confirm({ title: 'Are you with the patient now?', body: 'They can sign on their phone for the next 2 hours.', yes: "I'm with them" })) withMe.mutate(surgeryId) }}>I'm with the patient</button>
          )}
          {withMe.isError && <Note tone="alarm">{withMe.error.message}</Note>}
        </>
      )}
    </Panel>
  )
}

export default ConsentCard

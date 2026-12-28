import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Choice, Note } from '@/components/ui'
import type { Flag, LabOrder, LabTest, Report } from '../../types'
import type { Line } from '../../lib/lines'

const FLAGS: Array<{ value: Flag; label: string }> = [
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: '↑ High' },
  { value: 'LOW', label: '↓ Low' },
  { value: 'ABNORMAL', label: 'Not normal' },
  { value: 'CRITICAL', label: '! Critical' },
]

const linesFor = (test: LabTest | undefined): Line[] =>
  test && test.items.length > 0
    ? test.items.map((i) => ({ label: i.label, value: '', unit: i.unit ?? '', range: '', flag: '', fixed: true }))
    : [{ label: '', value: '', unit: '', range: '', flag: '', fixed: false }]

type Props = {
  order: LabOrder
  test: LabTest | undefined
  sending: boolean
  error: Error | null
  /** reason is set only when correcting a sent result. */
  onSend: (report: Report, reason?: string) => void
  /** Correcting a sent result: start from what was sent, and ask why. */
  correcting?: { lines: Line[]; summary: string | null }
}

// One result, written by the scientist: the value, the range the lab works to, and the flag.
// The app does not set ranges or flags itself.
const ResultForm = ({ order, test, sending, error, onSend, correcting }: Props) => {
  const confirm = useConfirm()
  const [lines, setLines] = useState<Line[]>(() => correcting?.lines ?? linesFor(test))
  const [summary, setSummary] = useState(correcting?.summary ?? '')
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState<string | null>(null)
  const set = (i: number, change: Partial<Line>) => {
    setMissing(null)
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...change } : l)))
  }
  const critical = lines.some((l) => l.flag === 'CRITICAL')

  const send = async () => {
    const empty = lines.findIndex((l) => !l.label.trim() || !l.value.trim() || !l.flag)
    if (empty >= 0) {
      const l = lines[empty]
      setMissing(!l.label.trim() ? `Line ${empty + 1} needs a name.` : !l.value.trim() ? `${l.label} needs a value.` : `${l.label} needs a flag.`)
      return
    }
    if (correcting && !reason.trim()) { setMissing('Say why the result is being corrected.'); return }
    const ok = await confirm(correcting ? {
      title: `Send the correction to ${order.orderedBy}?`,
      body: 'The old result is kept with your reason. If it was signed, the doctor signs it again before the patient sees it.',
      yes: 'Send the correction',
    } : {
      title: `Send this result to ${order.orderedBy}?`,
      body: 'The doctor sees it straight away. To change it later, send a correction with a reason.',
      yes: 'Send the result',
    })
    if (!ok) return
    onSend({
      summary: summary.trim() || null,
      values: lines.map((l) => ({ label: l.label.trim(), value: l.value.trim(), unit: l.unit.trim() || null, range: l.range.trim() || null, flag: l.flag as Flag })),
    }, correcting ? reason.trim() : undefined)
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send() }}>
      {lines.map((l, i) => (
        <fieldset key={i} className="flex flex-col gap-2.5 rounded-2xl border-[1.5px] border-line p-3.5">
          <legend className="px-1 text-sm font-semibold">{l.fixed ? l.label : `Line ${i + 1}`}</legend>
          {!l.fixed && (
            <label className="flex flex-col gap-1 text-sm">What was measured
              <input className={inputCls} value={l.label} maxLength={80} onChange={(e) => set(i, { label: e.target.value })} />
            </label>
          )}
          <div className="grid gap-2.5 sm:grid-cols-[1.2fr_0.8fr_1.2fr]">
            <label className="flex flex-col gap-1 text-sm">Value
              <input className={inputCls} value={l.value} maxLength={80} onChange={(e) => set(i, { value: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">Unit
              <input className={inputCls} value={l.unit} maxLength={20} onChange={(e) => set(i, { unit: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">Range the lab uses
              <input className={inputCls} value={l.range} maxLength={80} placeholder="Optional" onChange={(e) => set(i, { range: e.target.value })} />
            </label>
          </div>
          <Choice<Flag | ''> label={`Flag for ${l.label || `line ${i + 1}`}`} value={l.flag} options={FLAGS} onChange={(flag) => set(i, { flag })} />
          {!l.fixed && lines.length > 1 && (
            <button type="button" className={`${btn.small} self-start`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Remove this line</button>
          )}
        </fieldset>
      ))}
      <button type="button" className={`${btn.secondary} self-start`}
        onClick={() => setLines((ls) => [...ls, { label: '', value: '', unit: '', range: '', flag: '', fixed: false }])}>Add another line</button>
      <label className="flex flex-col gap-1 text-sm">Note for the doctor
        <textarea className={`${inputCls} min-h-20 py-2`} value={summary} maxLength={1000} placeholder="Optional. For example: sample slightly haemolysed." onChange={(e) => setSummary(e.target.value)} />
      </label>
      {correcting && (
        <label className="flex flex-col gap-1 text-sm font-semibold">Why it is being corrected
          <input className={inputCls} value={reason} maxLength={300} placeholder="e.g. Wrong tube; re-run on the right sample" onChange={(e) => { setReason(e.target.value); setMissing(null) }} />
        </label>
      )}
      {critical && <Note tone="alarm">! Phone {order.orderedBy} now. Their screens show an alert too, but don't rely on it.</Note>}
      {missing && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{missing}</p>}
      {error && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{error.message}</p>}
      <button type="submit" className={btn.primary} disabled={sending}>{sending ? 'Sending…' : correcting ? `Send the correction to ${order.orderedBy}` : `Send to ${order.orderedBy}`}</button>
    </form>
  )
}

export default ResultForm

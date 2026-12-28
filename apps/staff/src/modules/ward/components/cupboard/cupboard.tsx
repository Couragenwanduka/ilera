import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { isLive } from '@/lib/config'
import { lagosDay, lagosTime } from '@/lib/format'
import { useMedicines } from '@/modules/pharmacy'
import { useCount, useCupboard, useCupboardMoves, useIssue } from '../../hooks/use-ward'
import { useWardPick } from '../../hooks/use-ward-pick'
import type { CupboardLine } from '../../types'
import WardSelect from '../ward-select'

const MOVE = { ISSUED: 'From the pharmacy', GIVEN: 'Given', COUNTED: 'Counted' }

const Row = ({ wardId, l }: { wardId: string; l: CupboardLine }) => {
  const count = useCount()
  const [open, setOpen] = useState(false)
  const [n, setN] = useState('')
  const [note, setNote] = useState('')
  const moves = useCupboardMoves(wardId, open ? l.medicineId : null)
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex flex-1 flex-col">
          <span className="font-semibold">{l.medicine}</span>
          <span className="sub text-sm">{l.givenLast7Days} given in 7 days · {l.countedAt ? `counted ${lagosDay(l.countedAt)} ${lagosTime(l.countedAt)}${l.countedBy ? ` by ${l.countedBy}` : ''}` : 'not counted yet'}</span>
        </span>
        <span className={`font-mono text-lg font-semibold ${l.onHand <= 0 ? 'text-alarm' : ''}`}>{l.onHand}</span>
        <button type="button" className={btn.small} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Count'}</button>
      </div>
      {l.needsCount && <Note tone="kola"><span className="font-bold">! </span>More was given than the cupboard shows. Count it.</Note>}
      {open && (
        <div className="flex flex-col gap-2 rounded-xl bg-desk p-3">
          <form className="flex flex-wrap gap-2" onSubmit={(e) => {
            e.preventDefault()
            count.mutate({ wardId, medicineId: l.medicineId, count: Number(n), note: note.trim() }, { onSuccess: () => { setN(''); setNote(''); setOpen(false) } })
          }}>
            <input aria-label={`How many ${l.medicine} are in the cupboard`} inputMode="numeric" className={`${inputCls} w-28`} value={n}
              onChange={(e) => setN(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Counted" />
            <input aria-label="Note on the count" className={`${inputCls} min-w-40 flex-1`} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. one dropped" />
            <button className={btn.small} disabled={n === '' || count.isPending}>Save count</button>
          </form>
          {count.isError && <p role="alert" className="text-sm text-alarm">! {count.error.message}</p>}
          {moves.data && (
            <ul className="sub flex flex-col gap-0.5 text-xs">
              {moves.data.map((m, i) => <li key={i}>{lagosDay(m.at)} {lagosTime(m.at)} · {MOVE[m.reason]} · {m.change > 0 ? `+${m.change}` : m.change}{m.note ? ` · ${m.note}` : ''}{m.by ? ` · ${m.by}` : ''}</li>)}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

const IssueForm = ({ wardId }: { wardId: string }) => {
  const medicines = useMedicines()
  const issue = useIssue()
  const [medicineId, setMedicineId] = useState('')
  const [qty, setQty] = useState('')
  const m = medicines.data?.find((x) => x.id === medicineId)
  return (
    <Panel label="Send to this ward">
      <Title>Send to this ward</Title>
      <form className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault()
        issue.mutate({ wardId, medicineId, quantity: Number(qty) }, { onSuccess: () => { setQty(''); setMedicineId('') } })
      }}>
        <select aria-label="Medicine to send" className={inputCls} value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
          <option value="">Pick a medicine</option>
          {medicines.data?.map((x) => <option key={x.id} value={x.id}>{x.name} {x.strength} · {x.inStock} on the shelf</option>)}
        </select>
        <input aria-label="How many to send" inputMode="numeric" className={inputCls} value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="How many" />
        {issue.isError && <p role="alert" className="text-sm text-alarm">! {issue.error.message}</p>}
        <button className={`${btn.primary} self-start`} disabled={!medicineId || !Number(qty) || issue.isPending}>
          {m && Number(qty) ? `Send ${qty} ${m.name}` : 'Send'}
        </button>
        <p className="sub text-[13px]">They come off the pharmacy shelf, the batch that runs out first.</p>
      </form>
    </Panel>
  )
}

// The medicine cupboard on a ward: what the pharmacy sent, less what was given, set right by counts.
const CupboardLive = ({ pharmacy }: { pharmacy: boolean }) => {
  const { wards, id, setId } = useWardPick()
  const cupboard = useCupboard(id)
  if (wards.isPending) return <Loading label="Loading wards" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  return (
    <>
      <WardSelect wards={wards.data} id={id} onChange={setId} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="In the cupboard">
          <Title>In the cupboard</Title>
          {cupboard.isPending && <Loading label="Loading the cupboard" />}
          {cupboard.isError && <ErrorCard title="We could not load the cupboard." body={cupboard.error.message} />}
          {cupboard.data?.length === 0 && <p className="sub text-sm">Nothing has been sent to this ward yet.</p>}
          <ul className="flex flex-col divide-y divide-rule">{cupboard.data?.map((l) => <Row key={l.medicineId} wardId={id!} l={l} />)}</ul>
          <p className="sub text-[13px]">A dose is never held for the count. If the number goes below zero, count the cupboard.</p>
        </Panel>
        {pharmacy && id && <IssueForm wardId={id} />}
      </div>
    </>
  )
}

const CupboardPage = ({ pharmacy = false }: { pharmacy?: boolean }) => (
  <>
    <PageHead kicker={pharmacy ? 'Stock on the wards' : 'Medicines kept on the ward'} title={pharmacy ? 'Ward cupboards' : 'Ward cupboard'} />
    {isLive ? <CupboardLive pharmacy={pharmacy} /> : <p className="panel sub p-4 text-sm">This screen works with the live API only.</p>}
  </>
)

export default CupboardPage

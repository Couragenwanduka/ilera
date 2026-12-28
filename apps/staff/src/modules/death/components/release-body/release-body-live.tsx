import { CallButton } from '@/modules/records'
import { ErrorCard, Loading, naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import {
  useBelongings, useBillTalk, useColleagues, useDeath, useDeaths, useFamilyCall, useIdCheck, useMortuary, usePoliceCleared, useRelease, useReleaseForm,
} from '../../hooks/use-death'
import type { BillTalk, DeathView, IdKind } from '../../types'

const WHEN: Array<[BillTalk, string, string]> = [['AFTER', 'After the burial', 'Patient support calls in 7 days'], ['PLAN', 'A payment plan', 'Monthly, no interest'], ['WAIVE_ASK', 'Ask to waive it', 'Goes to the finance lead']]
const IDS: Array<[IdKind, string]> = [['NIN', 'NIN card'], ['PASSPORT', 'Passport'], ['DRIVERS', "Driver's licence"], ['VOTERS', "Voter's card"], ['OTHER', 'Other']]

const Belongings = ({ d }: { d: DeathView }) => {
  const colleagues = useColleagues()
  const add = useBelongings()
  const [items, setItems] = useState('')
  const [second, setSecond] = useState('')
  const list = d.release?.belongings ?? []
  return (
    <Panel label="Belongings"><Title>Belongings, counted by two people</Title>
      {list.length ? <ul className="flex flex-col gap-1 text-sm">{list.map((b) => <li key={b.id}>{b.item} <span className="sub">· {b.countedBy} and {b.secondBy}</span></li>)}</ul> : <p className="sub text-sm">None counted yet.</p>}
      {!d.release?.releasedAt && (
        <div className="flex flex-col gap-2">
          <textarea rows={2} aria-label="Items, one per line" placeholder="One item per line, e.g. a watch" className={inputCls} value={items} onChange={(e) => setItems(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <select aria-label="Second person" className={`${inputCls} max-w-[240px]`} value={second} onChange={(e) => setSecond(e.target.value)}>
              <option value="">Counted with…</option>
              {colleagues.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button type="button" className={btn.small} disabled={!items.trim() || !second || add.isPending}
              onClick={() => add.mutate({ id: d.id, items: items.split('\n').map((x) => x.trim()).filter(Boolean), secondBy: second }, { onSuccess: () => setItems('') })}>Save</button>
          </div>
          {add.isError && <p role="alert" className="text-sm text-alarm">! {add.error.message}</p>}
        </div>
      )}
    </Panel>
  )
}

/** The morning call to the family: due at 09:00 the day after the death was signed. */
const FamilyCall = ({ d }: { d: DeathView }) => {
  const call = useFamilyCall()
  const [note, setNote] = useState('')
  const [now] = useState(() => Date.now())
  const due = new Date(d.familyCallDueAt).getTime() <= now
  return (
    <Panel label="Call the family">
      <Title>Call the family</Title>
      {d.familyCalledAt ? (
        <Note tone="safe">Called by {d.familyCalledBy ?? 'staff'}, {lagosDay(d.familyCalledAt)} {lagosTime(d.familyCalledAt)}.{d.familyCallNote ? ` ${d.familyCallNote}` : ''}</Note>
      ) : (
        <>
          <p className={`text-sm ${due ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{due ? 'Due now' : 'Due'} · {lagosDay(d.familyCallDueAt)} {lagosTime(d.familyCallDueAt)}. A short call to see how they are and what they need from the hospital.</p>
          {d.patient && <CallButton patientId={d.patient.id} who="KIN" label="Show the next of kin's number" />}
          <textarea rows={2} maxLength={300} aria-label="Note about the call" placeholder="Optional, e.g. spoke to her son; collecting tomorrow" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
          {call.isError && <p role="alert" className="text-sm text-alarm">! {call.error.message}</p>}
          <button type="button" className={`${btn.secondary} self-start`} disabled={call.isPending} onClick={() => call.mutate({ id: d.id, note: note.trim() })}>{call.isPending ? 'Saving…' : 'We called them'}</button>
        </>
      )}
    </Panel>
  )
}

const Detail = ({ id }: { id: string }) => {
  const confirm = useConfirm()
  const death = useDeath(id)
  const mortuary = useMortuary()
  const police = usePoliceCleared()
  const idCheck = useIdCheck()
  const form = useReleaseForm()
  const bill = useBillTalk()
  const release = useRelease()
  const [ref, setRef] = useState('')
  const [kin, setKin] = useState<{ kinName: string; relation: string; idKind: IdKind } | null>(null)
  const [to, setTo] = useState('')
  if (death.isPending) return <Loading label="Loading" />
  if (death.isError) return <ErrorCard title="We could not load this." body={death.error.message} />
  const d = death.data
  const r = d.release
  const who = d.patient?.name ?? d.description ?? 'Not known yet'
  const err = mortuary.error ?? police.error ?? idCheck.error ?? form.error ?? bill.error ?? release.error
  const step = (key: string) => r?.steps.find((s) => s.key === key)

  return (
    <>
      <PageHead kicker={`Died ${lagosDay(d.diedAt)} ${lagosTime(d.diedAt)}${d.ward ? ` · ${d.ward}` : ''}${d.mortuaryAt ? ` · in the mortuary since ${lagosTime(d.mortuaryAt)}` : ''}`} title={`Release ${who}`}
        right={<span className="flex items-center gap-2 self-center">
          {d.burialToday && <span className="chip rounded-full px-3 py-1 text-sm">Burial today</span>}
          <Link to={`/admin/death-notice/${d.id}`} className={`${btn.small} h-10`}>Death notice</Link>
        </span>} />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Steps">
            <ol className="flex flex-col gap-2.5">
              {r?.steps.map((s) => {
                const ok = s.state !== 'WAITING'
                return (
                  <li key={s.key} className="flex flex-col gap-2 rounded-2xl bg-desk p-3.5">
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm font-bold ${ok ? 'bg-accent text-white' : 'border-2 border-line'}`}>{ok ? '✓' : ''}</span>
                      <span className="flex flex-1 flex-col"><span className="font-semibold">{s.label}<span className="sr-only">{ok ? ', done' : ', to do'}</span></span>{s.detail && <span className="sub text-[13px]">{s.detail}</span>}</span>
                      {s.key === 'FORM' && !ok && step('ID')?.state === 'DONE' && <button type="button" className={btn.small} disabled={form.isPending} onClick={() => form.mutate(d.id)}>Family signed, I witnessed</button>}
                      {s.key === 'ID' && !ok && !kin && <button type="button" className={btn.small} onClick={() => setKin({ kinName: '', relation: '', idKind: 'NIN' })}>Check ID</button>}
                    </div>
                    {s.key === 'POLICE' && !ok && (
                      <div className="flex gap-2"><input aria-label="Police report reference" placeholder="Police report reference" className={inputCls} value={ref} onChange={(e) => setRef(e.target.value)} />
                        <button type="button" className={btn.small} disabled={!ref.trim() || police.isPending} onClick={() => police.mutate({ id: d.id, reference: ref.trim() })}>Received</button></div>
                    )}
                    {s.key === 'ID' && !ok && kin && (
                      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                        <input aria-label="Their name" placeholder="Their name" className={inputCls} value={kin.kinName} onChange={(e) => setKin({ ...kin, kinName: e.target.value })} />
                        <input aria-label="Relation" placeholder="Son, wife…" className={inputCls} value={kin.relation} onChange={(e) => setKin({ ...kin, relation: e.target.value })} />
                        <select aria-label="ID seen" className={inputCls} value={kin.idKind} onChange={(e) => setKin({ ...kin, idKind: e.target.value as IdKind })}>{IDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                        <button type="button" className={btn.small} disabled={!kin.kinName.trim() || !kin.relation.trim() || idCheck.isPending} onClick={() => idCheck.mutate({ id: d.id, ...kin }, { onSuccess: () => setKin(null) })}>Checked</button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
            {!d.mortuaryAt && <button type="button" className={`${btn.secondary} self-start`} disabled={mortuary.isPending} onClick={() => mortuary.mutate(d.id)}>Moved to the mortuary</button>}
            {!d.patient && <Note tone="kola">Release waits until their record is linked. Link it from the emergency case.</Note>}
            {err && <Note tone="alarm">{err.message}</Note>}
            {r?.releasedAt ? <Note tone="safe">Released to {r.releasedTo} by {r.releasedBy}, {lagosDay(r.releasedAt)} {lagosTime(r.releasedAt)}.</Note> : (
              <div className="flex flex-wrap gap-2">
                <input aria-label="Released to" placeholder={`Released to (e.g. ${r?.kinName ?? 'the family'})`} className={`${inputCls} flex-1`} value={to} onChange={(e) => setTo(e.target.value)} />
                <button type="button" disabled={!r?.ready || !to.trim() || release.isPending} className={`h-12 rounded-2xl px-5 font-semibold ${r?.ready ? 'bg-accent text-white' : 'bg-mist text-muted'}`}
                  onClick={async () => { if (await confirm({ title: `Release ${who}?`, body: `To ${to.trim()}. This is recorded and can’t be undone.`, yes: 'Release' })) release.mutate({ id: d.id, releasedTo: to.trim() }) }}>
                  {r?.ready ? 'Release' : `${r?.steps.filter((s) => s.state === 'WAITING').length ?? 0} steps left`}
                </button>
              </div>
            )}
          </Panel>
          <Belongings d={d} />
        </div>
        <div className="flex flex-col gap-5">
          <FamilyCall d={d} />
          <Panel label="The bill">
            <Title>The bill</Title>
            {r?.billLeftKobo != null ? <p className="flex justify-between text-sm font-semibold"><span>Left to pay</span><span className="font-mono">{naira(r.billLeftKobo / 100)}</span></p> : <p className="sub text-sm">No bill yet.</p>}
            <Note tone="safe">The body is never held for a bill.</Note>
          </Panel>
          <Panel label="When to talk about it">
            <Title>When to talk about it</Title>
            <div role="radiogroup" aria-label="When to talk about the bill" className="flex flex-col gap-2">
              {WHEN.map(([k, l, s]) => (
                <button key={k} type="button" role="radio" aria-checked={r?.billTalk === k} disabled={bill.isPending} onClick={() => bill.mutate({ id: d.id, when: k })}
                  className={`flex flex-col rounded-xl px-3.5 py-2.5 text-left ${r?.billTalk === k ? 'bg-accent text-white' : 'bg-desk'}`}><span className="font-semibold">{l}</span><span className="text-[13px] opacity-80">{s}</span></button>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}

// The admin desk releases a body to the family, step by step. The bill never holds it.
const ReleaseLive = () => {
  const deaths = useDeaths()
  const [picked, setPicked] = useState<string | null>(null)
  if (deaths.isPending) return <Loading label="Loading" />
  if (deaths.isError) return <ErrorCard title="We could not load the list." body={deaths.error.message} />
  // Waiting first (the API sorts them), then those released in the last 30 days, for the notice and the call.
  const all = deaths.data
  const id = picked ?? all[0]?.id ?? null

  return (
    <>
      <nav className="text-sm"><Link to="/admin/beds" className="font-semibold text-accent">← Beds</Link></nav>
      {all.length > 1 && (
        <div role="tablist" aria-label="Deaths" className="flex flex-wrap gap-2">
          {all.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === id} onClick={() => setPicked(x.id)} className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${x.id === id ? 'bg-ink text-white' : 'chip'}`}>
              {x.who}{x.burialToday && !x.released && <Pill tone="kola">today</Pill>}{x.familyCallDue && <Pill tone="kola">call due</Pill>}{x.released && <Pill tone="muted">released</Pill>}
            </button>
          ))}
        </div>
      )}
      {id ? <Detail key={id} id={id} /> : <><PageHead title="Release" /><p className="sub">Nobody is waiting to be released.</p></>}
    </>
  )
}

export default ReleaseLive

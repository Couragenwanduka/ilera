import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { DeskPayment } from '@/modules/billing'
import RxDetails from '../rx-details'
import { useCollectPrescription, usePharmacyQueue } from '../../hooks/use-pharmacy'
import type { Prescription } from '../../types'
import { birthDate, daysSince, lagosTime } from '@/lib/format'
import { pharmacyApi } from '../../api'

// The window: find the bag, check who it is, explain, hand over. Real data.
const CollectLive = () => {
  const confirm = useConfirm()
  const queue = usePharmacyQueue()
  const collect = useCollectPrescription()
  const [picked, setPicked] = useState<Prescription | null>(null)
  const [code, setCode] = useState('')
  const [lookup, setLookup] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null })
  const ready = queue.data?.ready ?? []
  const rx = picked ?? ready[0] ?? null

  const find = async () => {
    if (!code.trim()) return
    setLookup({ busy: true, error: null })
    try {
      const hit = await pharmacyApi.findPrescription(code.trim())
      setPicked(hit); setCode(''); collect.reset()
      setLookup({ busy: false, error: hit.status === 'READY' ? null : hit.status === 'COLLECTED' ? `${hit.reference} was already collected${hit.collectedAt ? ` at ${lagosTime(hit.collectedAt)}` : ''}.` : `${hit.reference} is not ready yet.` })
    } catch (e) {
      setLookup({ busy: false, error: (e as Error).message })
    }
  }

  if (queue.isPending) return <Loading label="Loading the collection desk" />
  if (queue.isError) return <ErrorCard title="We could not load the collection desk." body={queue.error.message} />
  const first = rx?.patient.name.split(' ')[0]
  const [pronoun, their] = rx?.patient.gender === 'FEMALE' ? ['her', 'her'] : rx?.patient.gender === 'MALE' ? ['him', 'his'] : ['them', 'their']

  return (
    <>
      <PageHead kicker={`Collection window · ${ready.length} ready`} title="Collection desk" />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Find the prescription">
            <Title>Find the prescription</Title>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void find() }}>
              <input aria-label="RX number" className={inputCls} value={code} onChange={(e) => { setCode(e.target.value); setLookup({ busy: false, error: null }) }} placeholder="RX number, e.g. 3 or RX-00003" />
              <button className={btn.small + ' h-auto'} disabled={lookup.busy}>{lookup.busy ? 'Finding…' : 'Find'}</button>
            </form>
            {lookup.error && <p role="alert" className="text-sm font-semibold text-[#8A3F0E]">! {lookup.error}</p>}
          </Panel>
          <Panel label="Ready, not collected">
            <Title>Ready, not collected</Title>
            {ready.length === 0 && <p className="sub text-sm">Nothing is waiting.</p>}
            <ul className="flex flex-col gap-1.5">
              {ready.map((x) => {
                const days = x.readyAt ? daysSince(x.readyAt) : 0
                return (
                  <li key={x.id}>
                    <button type="button" aria-pressed={rx?.id === x.id} onClick={() => { setPicked(x); collect.reset(); setLookup({ busy: false, error: null }) }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${rx?.id === x.id ? 'bg-accent-soft' : 'hover:bg-desk'}`}>
                      <span className="flex-1 font-semibold">{x.patient.name}</span>
                      {days >= 1 ? <Pill tone={days >= 5 ? 'kola' : 'muted'}>Waiting {days} {days === 1 ? 'day' : 'days'}</Pill> : <span className="sub font-mono text-[13px]">{x.reference}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </div>
        {rx && (
          <Panel label={rx.patient.name} className="self-start">
            <RxDetails rx={rx} />
            {rx.dateOfBirth && <p className="rounded-xl bg-desk px-3.5 py-2.5 text-[15px]">Ask {pronoun} for {their} date of birth · <span className="font-mono font-semibold">{birthDate(rx.dateOfBirth)}</span></p>}
            <Note>Read each label out to {first} before you hand the bag over.</Note>
            {collect.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{collect.error.message}</p>}
            {rx.status === 'COLLECTED' ? (
              <p className={btn.done} role="status">✓ Collected{rx.collectedAt ? ` · ${lagosTime(rx.collectedAt)}` : ''}{rx.handedBy ? ` by ${rx.handedBy}` : ''}</p>
            ) : (
              <button type="button" className={btn.primary} disabled={rx.status !== 'READY' || collect.isPending}
                onClick={async () => { if (await confirm({ title: 'Hand over the medicines?', body: 'This records who handed them over, and when.', yes: 'Hand over' })) collect.mutate(rx.id, { onSuccess: (done) => setPicked(done) }) }}>
                {collect.isPending ? 'Saving…' : 'Hand over and mark collected'}
              </button>
            )}
            <DeskPayment key={rx.patient.id} patientId={rx.patient.id} firstName={first ?? ''} />
          </Panel>
        )}
      </div>
    </>
  )
}

export default CollectLive

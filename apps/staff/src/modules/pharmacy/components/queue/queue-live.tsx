import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Pill } from '@/components/ui'
import RxDetails from '../rx-details'
import { usePharmacyQueue, useReadyPrescription, useStartPrescription } from '../../hooks/use-pharmacy'
import type { Prescription } from '../../types'
import { daysSince, lagosDay, lagosTime } from '@/lib/format'

type Tab = 'fresh' | 'preparing' | 'ready'
const TABS: Array<[Tab, string]> = [['fresh', 'New'], ['preparing', 'Preparing'], ['ready', 'Ready']]

const Failed = ({ error }: { error: Error | null }) =>
  error ? <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{error.message}</p> : null

// New prescriptions, the ones being made up, and the ones waiting at the window. Real data.
const QueueLive = () => {
  const confirm = useConfirm()
  const queue = usePharmacyQueue()
  const start = useStartPrescription()
  const ready = useReadyPrescription()
  const [tab, setTab] = useState<Tab>('fresh')
  const [picked, setPicked] = useState<string | null>(null)
  const list = queue.data?.[tab] ?? []
  const rx: Prescription | undefined = list.find((x) => x.id === picked) ?? list[0]

  if (queue.isPending) return <Loading label="Loading prescriptions" />
  if (queue.isError) return <ErrorCard title="We could not load the prescriptions." body={queue.error.message} />

  return (
    <>
      <PageHead kicker="Pharmacy" title="Prescriptions" />
      <div role="tablist" aria-label="Prescriptions" className="flex gap-1.5">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => { setTab(k); setPicked(null); start.reset(); ready.reset() }}
            className={`h-10 rounded-full px-4 text-sm font-semibold ${tab === k ? 'bg-accent text-white' : 'chip'}`}>{l} <span className="ml-1 opacity-80">{queue.data[k].length}</span></button>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <ul className="flex flex-col gap-2" role="tabpanel">
          {list.length === 0 && <li className="panel sub p-4 text-sm">{tab === 'fresh' ? 'No new prescriptions.' : tab === 'preparing' ? 'Nothing is being prepared.' : 'Nothing is waiting at the window.'}</li>}
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" aria-pressed={rx?.id === x.id} onClick={() => { setPicked(x.id); start.reset(); ready.reset() }}
                className={`panel flex w-full items-center gap-3 p-4 text-left ${rx?.id === x.id ? 'ring-2 ring-accent' : ''}`}>
                <span className="flex flex-1 flex-col">
                  <span className="font-semibold">{x.patient.name}</span>
                  <span className="sub text-[13px]"><span className="font-mono">{x.reference}</span> · {x.prescribedBy} · {daysSince(x.prescribedAt) > 0 ? `${lagosDay(x.prescribedAt)} ` : ''}{lagosTime(x.prescribedAt)}</span>
                </span>
                {x.patient.allergies.length > 0 && <Pill tone="alarm">! Allergy</Pill>}
                <Pill>{x.items.length === 1 ? '1 item' : `${x.items.length} items`}</Pill>
              </button>
            </li>
          ))}
        </ul>
        {rx && (
          <Panel label={rx.patient.name} className="self-start">
            <RxDetails rx={rx} />
            {rx.status === 'NEW' && (
              <>
                <Failed error={start.error} />
                <button type="button" className={btn.primary} disabled={start.isPending}
                  onClick={async () => { if (await confirm({ title: 'Start preparing this?', body: 'It moves to Preparing with your name on it.', yes: 'Start' })) start.mutate(rx.id, { onSuccess: () => setTab('preparing') }) }}>
                  {start.isPending ? 'Starting…' : 'Start preparing'}
                </button>
              </>
            )}
            {rx.status === 'PREPARING' && (
              <>
                <Note>Prepared by {rx.preparedBy ?? 'a pharmacist'} since {rx.preparingAt ? lagosTime(rx.preparingAt) : '–'}. A different pharmacist checks each medicine against its label, then marks it ready.</Note>
                <Failed error={ready.error} />
                <button type="button" className={btn.primary} disabled={ready.isPending}
                  onClick={async () => { if (await confirm({ title: 'Checked and ready?', body: 'The medicines come off the stock count, and it goes to the window.', yes: 'Mark ready' })) ready.mutate(rx.id, { onSuccess: () => setTab('ready') }) }}>
                  {ready.isPending ? 'Saving…' : 'I checked it · mark ready'}
                </button>
              </>
            )}
            {rx.status === 'READY' && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="sub flex-1 text-sm">Checked by {rx.checkedBy ?? 'a pharmacist'} at {rx.readyAt ? lagosTime(rx.readyAt) : '–'}.</p>
                <Link to="/pharmacy/collect" className={btn.secondary}>Open the collection desk</Link>
              </div>
            )}
          </Panel>
        )}
      </div>
    </>
  )
}

export default QueueLive

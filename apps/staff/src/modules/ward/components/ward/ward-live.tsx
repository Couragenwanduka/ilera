import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { AllergyPills } from '@/modules/visits'
import { useCleanBed, useWard, useWards } from '../../hooks/use-ward'
import type { BedView } from '../../types'
import { lagosDay } from '@/lib/format'
import { patientLine } from '@/modules/records'

const STYLE: Record<BedView['state'], string> = {
  OCCUPIED: 'bg-teal-soft text-teal',
  FREE: 'border-[1.5px] border-dashed border-line text-muted',
  CLEANING: 'bg-[repeating-linear-gradient(45deg,#ECEEF5,#ECEEF5_6px,#F6F7FB_6px,#F6F7FB_12px)] text-muted',
  CLOSED: 'bg-mist text-muted',
}
const LEGEND: Array<[BedView['state'], string]> = [['OCCUPIED', 'In use'], ['FREE', 'Free'], ['CLEANING', 'Cleaning']]

// One ward's beds: who is in each, their care plan, and beds to clean. Real data.
const WardLive = () => {
  const confirm = useConfirm()
  const wards = useWards()
  const [wardId, setWardId] = useState<string | null>(null)
  const id = wardId ?? wards.data?.find((w) => w.code === 'W2')?.id ?? wards.data?.[0]?.id ?? null
  const ward = useWard(id)
  const clean = useCleanBed()
  const [picked, setPicked] = useState<string | null>(null)

  if (wards.isPending) return <Loading label="Loading wards" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  const beds = ward.data?.beds ?? []
  const bed = beds.find((b) => b.id === picked) ?? beds.find((b) => b.stay) ?? beds[0]
  const w = ward.data?.ward

  return (
    <>
      <PageHead kicker="Beds, who is in them, and what they need" title="Ward and beds" right={
        <select aria-label="Ward" className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold" value={id ?? ''} onChange={(e) => { setWardId(e.target.value); setPicked(null); clean.reset() }}>
          {wards.data.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      } />
      {ward.isPending && <Loading label="Loading beds" />}
      {ward.isError && <ErrorCard title="We could not load this ward." body={ward.error.message} />}
      {w && bed && (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
          <Panel label="Beds">
            <div className="flex flex-wrap gap-4">{LEGEND.map(([k, l]) => <span key={k} className="sub flex items-center gap-1.5 text-xs"><span className={`h-3 w-4 rounded ${STYLE[k]}`} />{l}</span>)}</div>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {beds.map((b) => (
                <li key={b.id}>
                  <button type="button" aria-pressed={bed.id === b.id} onClick={() => { setPicked(b.id); clean.reset() }}
                    className={`flex h-24 w-full flex-col justify-between rounded-2xl p-3 text-left ${STYLE[b.state]} ${bed.id === b.id ? 'outline-3 outline-offset-2 outline-ink' : ''}`}>
                    <span className="text-xs font-semibold opacity-80">{b.label}</span>
                    <span className="text-sm font-semibold">{b.stay ? b.stay.patient.name : b.state === 'CLEANING' ? 'Needs cleaning' : b.state === 'FREE' ? 'Free, clean' : 'Closed'}</span>
                    {b.stay && <span className="text-xs opacity-85">Day {b.stay.day}</span>}
                  </button>
                </li>
              ))}
            </ul>
            <p className="sub text-sm" role="status">{w.occupied} in use · {w.free} free · {w.cleaning} cleaning</p>
          </Panel>
          <Panel label={bed.label}>
            {bed.stay ? (
              <>
                <p className="sub text-sm">{bed.label} · day {bed.stay.day} · {bed.stay.doctor}</p>
                <p className="font-display text-2xl font-bold">{bed.stay.patient.name}</p>
                <p className="sub text-sm">{patientLine(bed.stay.patient)} · <span className="font-mono">{bed.stay.patient.hospitalNumber}</span> · in since {lagosDay(bed.stay.admittedAt)}</p>
                <AllergyPills allergies={bed.stay.patient.allergies} />
                <div className="flex flex-col gap-0.5"><p className="sub text-xs font-semibold">Why they are here</p><p className="text-[15px]">{bed.stay.reason}</p></div>
                {bed.stay.carePlan.length > 0 && (
                  <>
                    <Title>Care plan</Title>
                    <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">{bed.stay.carePlan.map((c) => <li key={c}>{c}</li>)}</ul>
                  </>
                )}
              </>
            ) : bed.state === 'CLEANING' ? (
              <>
                <Title>{bed.label}</Title>
                <p className="text-[15px]">The last patient has gone home. Clean the bed, then mark it clean.</p>
                {clean.isError && <p role="alert" className="text-sm font-semibold text-[#8A3F0E]">! {clean.error.message}</p>}
                <button type="button" className={btn.primary} disabled={clean.isPending}
                  onClick={async () => { if (await confirm({ title: `Mark ${bed.label} clean?`, body: 'It goes back to the bed manager as free.', yes: 'Mark clean' })) clean.mutate(bed.id) }}>Mark clean</button>
              </>
            ) : <><Title>{bed.label}</Title><p className="sub">{bed.state === 'FREE' ? 'Free and clean. The bed manager can give it.' : 'Closed.'}</p></>}
            {bed.stay && <Link to={`/nurse/obs?ward=${id}&admission=${bed.stay.admissionId}`} className={`${btn.secondary} self-start`}>Take obs</Link>}
          </Panel>
        </div>
      )}
    </>
  )
}

export default WardLive

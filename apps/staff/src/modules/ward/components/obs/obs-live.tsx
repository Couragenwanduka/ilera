import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageHead, Panel, Pill } from '@/components/ui'
import { lagosTime, minutesSince } from '@/lib/format'
import { useHandover, useWard, useWards } from '../../hooks/use-ward'
import WardSelect from '../ward-select'
import ObsPanel from './obs-panel'

const ago = (iso: string) => {
  const m = minutesSince(iso)
  return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`
}

/** Minutes until a time; negative once it has passed. */
const minutesUntil = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 60_000)

const late = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)

// Ward obs: everyone in a bed on the ward, their last score, and a panel to take the next set.
const ObsLive = () => {
  const [params] = useSearchParams()
  const wards = useWards()
  const [wardId, setWardId] = useState<string | null>(params.get('ward'))
  const id = wardId ?? wards.data?.find((w) => w.code === 'W2')?.id ?? wards.data?.[0]?.id ?? null
  const ward = useWard(id)
  const handover = useHandover(id)
  const [picked, setPicked] = useState<string | null>(params.get('admission'))

  if (wards.isPending) return <Loading label="Loading wards" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  const inBeds = (ward.data?.beds ?? []).flatMap((b) => (b.stay ? [{ bed: b.label, stay: b.stay }] : []))
  const last = new Map((handover.data ?? []).map((h) => [h.admissionId, h]))
  const chosen = inBeds.find((x) => x.stay.admissionId === picked) ?? inBeds[0]

  return (
    <>
      <PageHead kicker="Ward" title="Ward obs" right={<WardSelect wards={wards.data} id={id} onChange={(w) => { setWardId(w); setPicked(null) }} />} />
      {ward.isPending && <Loading label="Loading the ward" />}
      {ward.isError && <ErrorCard title="We could not load this ward." body={ward.error.message} />}
      {ward.data && (
        <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
          <ul className="flex flex-col gap-2" aria-label="Patients on the ward">
            {inBeds.length === 0 && <li className="panel sub p-4 text-sm">Nobody is in a bed on this ward.</li>}
            {inBeds.map(({ bed, stay }) => {
              const h = last.get(stay.admissionId)
              return (
                <li key={stay.admissionId}>
                  <button type="button" aria-pressed={chosen?.stay.admissionId === stay.admissionId} onClick={() => setPicked(stay.admissionId)}
                    className={`panel flex w-full items-center gap-3 p-3.5 text-left ${chosen?.stay.admissionId === stay.admissionId ? 'ring-2 ring-teal' : ''}`}>
                    <span className="flex flex-1 flex-col">
                      <span className="font-semibold">{bed} · {stay.patient.name}</span>
                      <span className="sub text-[13px]">{h?.lastObsAt ? `Last obs ${ago(h.lastObsAt)}` : 'No obs yet'}</span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      {h?.lastNews2 != null && <Pill>NEWS2 {h.lastNews2}</Pill>}
                      {h?.obsDueAt && (minutesUntil(h.obsDueAt) < 0
                        ? <Pill tone="alarm">! Overdue {late(-minutesUntil(h.obsDueAt))}</Pill>
                        : <span className="sub text-xs">Due {lagosTime(h.obsDueAt)}</span>)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {chosen && (
            <Panel label={`Obs for ${chosen.stay.patient.name}`} className="self-start">
              <ObsPanel key={chosen.stay.admissionId} stay={chosen.stay} bed={chosen.bed} plan={last.get(chosen.stay.admissionId)} />
            </Panel>
          )}
        </div>
      )}
    </>
  )
}

export default ObsLive

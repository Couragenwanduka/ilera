import type { AmbulanceJob } from '../types'
import { useJobRoute, useMapConfig } from '../hooks/use-ambulance'

const THIS_HOSPITAL = 'This hospital'

type Props = { job: Pick<AmbulanceJob, 'id' | 'latitude' | 'longitude' | 'locationText' | 'destination'>; dark?: boolean }

/**
 * A map image of the pickup (P) and the hospital (H), the road distance and drive time, and
 * a link that opens turn-by-turn directions in Google Maps. Without map keys it says what is
 * missing; the job goes on either way.
 */
const JobRoute = ({ job, dark = false }: Props) => {
  const pin = job.latitude != null && job.longitude != null ? `${job.latitude},${job.longitude}` : null
  const route = useJobRoute(job.id, `${pin ?? job.locationText}|${job.destination}`)
  const config = useMapConfig()
  const c = config.data
  const pickup = pin ?? (job.locationText ? `${job.locationText}, Nigeria` : null)
  const hospital = job.destination === THIS_HOSPITAL && c?.hospitalLat != null && c.hospitalLng != null ? `${c.hospitalLat},${c.hospitalLng}` : null
  const image = c?.browserKey && pickup
    ? 'https://maps.googleapis.com/maps/api/staticmap?size=640x300&scale=2&maptype=roadmap'
      + `&markers=${encodeURIComponent(`color:red|label:P|${pickup}`)}`
      + (hospital ? `&markers=${encodeURIComponent(`color:blue|label:H|${hospital}`)}` : '')
      + `&key=${encodeURIComponent(c.browserKey)}`
    : null
  const r = route.data
  const sub = dark ? 'text-[#C8D2E2]' : 'sub'
  const link = dark ? 'text-[#2EC4A6]' : 'text-accent'
  return (
    <div className="flex flex-col gap-2">
      {image && <img src={image} alt={`Map: pickup${hospital ? ' and the hospital' : ''}`} className="w-full rounded-xl" loading="lazy" />}
      {route.isPending && <p className={`text-sm ${sub}`}>Working out the road…</p>}
      {r && r.km != null && <p className="text-[15px] font-semibold">{r.km} km by road · about {r.minutes} min with traffic now</p>}
      {r && r.problem && <p className={`text-sm ${sub}`}>No road distance: {r.problem}</p>}
      {route.isError && <p className={`text-sm ${sub}`}>No road distance: {route.error.message}</p>}
      {r?.directions && <a className={`text-sm font-semibold ${link}`} href={r.directions} target="_blank" rel="noreferrer">Directions in Google Maps</a>}
    </div>
  )
}

export default JobRoute

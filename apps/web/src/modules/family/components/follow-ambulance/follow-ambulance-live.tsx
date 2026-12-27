import { ErrorCard, Loading } from '@ilera/ui'
import { useParams } from 'react-router'
import Screen from '@/components/screen'
import { HOSPITAL } from '@/lib/demo/world'
import { Tracker } from '@/modules/ambulance'
import { useFamilyAmbulance } from '../../hooks/use-family'

// Family following an ambulance for someone they act for. It refreshes every 15 seconds.
const FollowAmbulanceLive = () => {
  const { id } = useParams()
  const trip = useFamilyAmbulance(id)

  return (
    <Screen title="Ambulance" back="/family">
      {trip.isPending && <Loading label="Finding the ambulance" />}
      {trip.isError && <ErrorCard title="We could not load the ambulance." body={trip.error.message} />}
      {trip.isSuccess && (trip.data ? <Tracker t={trip.data} /> : (
        <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
          <span className="font-display text-xl font-bold">No ambulance in the last day</span>
          <span className="text-sm text-muted">If they need one now, ask for it from your home screen.</span>
        </section>
      ))}
      <a href={`tel:${HOSPITAL.emergencyLine}`} className="mt-auto flex h-12 items-center justify-center rounded-2xl bg-alarm font-semibold text-white no-underline">Call {HOSPITAL.emergencyLine}</a>
    </Screen>
  )
}

export default FollowAmbulanceLive

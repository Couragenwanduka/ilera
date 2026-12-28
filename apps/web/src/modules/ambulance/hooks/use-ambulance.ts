import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ambulance } from '../api'
import type { NewRequest, NewTrip } from '../types'

const OPEN = ['NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING']

/** The patient's request from the last day. Checked every 10 seconds while a van is coming. */
export const useMyTrip = () =>
  useQuery({ queryKey: ['ambulance', 'mine'], queryFn: ambulance.mine, refetchInterval: (q) => (q.state.data && OPEN.includes(q.state.data.status) ? 10_000 : false) })

export const useAskForAmbulance = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (r: NewRequest) => ambulance.ask(r), onSuccess: (t) => qc.setQueryData(['ambulance', 'mine'], t) })
}

/** Planned trips for the patient or a family member they act for. */
export const usePlannedTrips = (patientId: string | undefined) =>
  useQuery({ queryKey: ['ambulance', 'trips', patientId], queryFn: () => ambulance.trips(patientId!), enabled: !!patientId })

const useRefreshTrips = () => {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['ambulance', 'trips'] })
}

export const useBookTrip = () => useMutation({ mutationFn: (t: NewTrip) => ambulance.book(t), onSuccess: useRefreshTrips() })
export const useCancelPlannedTrip = () => useMutation({ mutationFn: (id: string) => ambulance.cancelTrip(id), onSuccess: useRefreshTrips() })

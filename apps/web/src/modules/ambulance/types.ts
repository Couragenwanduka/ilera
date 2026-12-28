export type TripStatus = 'NEW' | 'DISPATCHED' | 'ON_SCENE' | 'TRANSPORTING' | 'AT_HOSPITAL' | 'CLOSED' | 'CANCELLED' | 'PASSED_ON'
export type Trip = {
  reference: string; status: TripStatus; complaint: string; locationText: string; destination: string; van: string | null; crew: string[]
  createdAt: string; dispatchedAt: string | null; onSceneAt: string | null; transportingAt: string | null; atHospitalAt: string | null; closedAt: string | null
}
export type NewRequest = { complaint: string; forSomeoneElse: boolean; locationText: string; phone?: string; latitude?: number; longitude?: number }

/** A planned (not emergency) trip, booked ahead. The desk confirms a van. */
export type PlannedTrip = {
  id: string; reference: string; patientId: string; patient: string; kind: 'HOME' | 'TRANSFER' | 'TEST'; pickupAt: string
  fromPlace: string; toPlace: string; andBack: boolean; needs: string | null; status: 'REQUESTED' | 'CONFIRMED' | 'DONE' | 'CANCELLED'
  van: string | null; cancelReason: string | null
}
export type NewTrip = { patientId: string; kind: PlannedTrip['kind']; pickupAt: string; fromPlace: string; toPlace: string; andBack: boolean; needs?: string }

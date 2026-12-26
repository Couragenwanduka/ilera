export type TripStatus = 'NEW' | 'DISPATCHED' | 'ON_SCENE' | 'TRANSPORTING' | 'AT_HOSPITAL' | 'CLOSED' | 'CANCELLED' | 'PASSED_ON'
export type Trip = {
  reference: string; status: TripStatus; complaint: string; locationText: string; destination: string; van: string | null; crew: string[]
  createdAt: string; dispatchedAt: string | null; onSceneAt: string | null; transportingAt: string | null; atHospitalAt: string | null; closedAt: string | null
}
export type NewRequest = { complaint: string; forSomeoneElse: boolean; locationText: string; phone?: string; latitude?: number; longitude?: number }

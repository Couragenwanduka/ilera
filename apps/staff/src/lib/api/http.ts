import { staffSession } from '../session'
import { ApiError, type Medicine, type NewPrescription, type PharmacyQueue, type Prescription, type DeskRow, type LabOrder, type LabResult, type LabTest, type NewOrder, type PatientSummary, type ResultSummary, type DoctorDay, type NewReading, type QueueItem, type StaffLoginResponse, type VisitDetail, type WalkIn } from './types'

// Talks to the Spring Boot API through the dev proxy (or nginx in Docker) at /api.
const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  const token = staffSession.get()?.token
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new ApiError('We could not reach the hospital system. Check the network and try again.', 0)
  }
  if (!res.ok) {
    // The API sends {"error": "..."} with a plain reason.
    const text = await res.text().catch(() => '')
    let message = ''
    try { message = (JSON.parse(text) as { error?: string }).error ?? '' } catch { /* not JSON */ }
    if (!message) {
      message = res.status === 401 ? 'Your sign-in has ended. Sign in again.'
        : res.status === 403 ? 'Your role cannot do this.'
          : 'The hospital system had a problem.'
    }
    if (res.status === 401 && path !== '/auth/staff-login') staffSession.signOut()
    throw new ApiError(message.length < 200 ? message : 'The hospital system had a problem.', res.status)
  }
  return (await res.json()) as T
}

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const api = {
  staffLogin: (staffNumber: string, pin: string) => post<StaffLoginResponse>('/auth/staff-login', { staffNumber, pin }),
  frontDesk: () => request<DeskRow[]>('/visits/front-desk'),
  checkIn: (appointmentId: string) => post<DeskRow>('/visits/check-in', { appointmentId }),
  walkIn: (w: WalkIn) => post<DeskRow>('/visits/walk-in', w),
  queue: () => request<QueueItem[]>('/visits/queue'),
  visit: (id: string) => request<VisitDetail>(`/visits/${id}`),
  recordVitals: (id: string, r: NewReading) => post<VisitDetail>(`/visits/${id}/vitals`, r),
  doctorToday: () => request<DoctorDay>('/visits/doctor/today'),
  startVisit: (id: string) => post<VisitDetail>(`/visits/${id}/start`),
  finishVisit: (id: string) => post<VisitDetail>(`/visits/${id}/finish`),
  searchPatients: (q: string) => request<PatientSummary[]>(`/patient-search?q=${encodeURIComponent(q)}`),
  labTests: () => request<LabTest[]>('/lab/tests'),
  orders: () => request<LabOrder[]>('/orders'),
  placeOrder: (o: NewOrder) => post<LabOrder[]>('/orders', o),
  cancelOrder: (id: string) => post<LabOrder>(`/orders/${id}/cancel`),
  resultsToReview: () => request<ResultSummary[]>('/results/to-review'),
  result: (id: string) => request<LabResult>(`/results/${id}`),
  signResult: (id: string, patientMessage: string) => post<LabResult>(`/results/${id}/sign`, { patientMessage }),
  medicines: () => request<Medicine[]>('/medicines'),
  countMedicine: (id: string, inStock: number) => post<Medicine>(`/medicines/${id}/count`, { inStock }),
  prescribe: (rx: NewPrescription) => post<Prescription>('/prescriptions', rx),
  prescriptionsForVisit: (visitId: string) => request<Prescription[]>(`/prescriptions?visitId=${encodeURIComponent(visitId)}`),
  cancelPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/cancel`),
  pharmacyQueue: () => request<PharmacyQueue>('/pharmacy/queue'),
  findPrescription: (reference: string) => request<Prescription>(`/pharmacy/find?reference=${encodeURIComponent(reference)}`),
  startPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/start`),
  readyPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/ready`),
  collectPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/collect`),
}

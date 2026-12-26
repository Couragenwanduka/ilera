import { staffSession } from '../session'
import { ApiError, type CallInfo, type CallPass, type Contact, type ConversationSummary, type OnlineVisit, type Thread, type ThreadItem, type AmbulanceBoard, type AmbulanceJob, type CrewView, type Handover, type JobPriority, type NewCall, type NewVitals, type Van, type VanState, type Bill, type Money, type PayMethod, type Prices, type Receipt, type Admission, type NewAdmission, type NewSurgery, type Slot, type Surgery, type TheatreDay, type WardDetail, type WardSummary, type CheckKey, type Urgency, type Medicine, type NewPrescription, type PharmacyQueue, type Prescription, type DeskRow, type LabOrder, type LabResult, type LabTest, type NewOrder, type PatientSummary, type ResultSummary, type DoctorDay, type NewReading, type QueueItem, type StaffLoginResponse, type VisitDetail, type WalkIn, type StockForecast, type BedForecast, type MissedForecast, type ModelsOverview, type ModelRun, type ResearchBuild } from './types'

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
  markMissed: (appointmentId: string) => post<DeskRow>(`/visits/appointments/${appointmentId}/missed`),
  stockForecast: () => request<StockForecast>('/forecasts/stock'),
  bedForecast: () => request<BedForecast>('/forecasts/beds'),
  missedForecast: () => request<MissedForecast>('/forecasts/missed'),
  models: () => request<ModelsOverview>('/admin/models'),
  runModels: () => post<ModelRun>('/admin/models/run'),
  rebuildResearch: () => post<ResearchBuild>('/admin/research/rebuild'),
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
  wards: () => request<WardSummary[]>('/wards'),
  ward: (id: string) => request<WardDetail>(`/wards/${id}`),
  cleanBed: (id: string) => post<unknown>(`/beds/${id}/clean`),
  requestBed: (a: NewAdmission) => post<Admission>('/admissions', a),
  waitingForBeds: () => request<Admission[]>('/admissions/waiting'),
  myAdmissions: () => request<Admission[]>('/admissions/mine'),
  admission: (id: string) => request<Admission>(`/admissions/${id}`),
  giveBed: (id: string, bedId: string) => post<Admission>(`/admissions/${id}/bed`, { bedId }),
  cancelAdmission: (id: string) => post<Admission>(`/admissions/${id}/cancel`),
  discharge: (id: string, summary: string) => post<Admission>(`/admissions/${id}/discharge`, { summary }),
  theatreDay: () => request<TheatreDay>('/theatres/day'),
  theatreSlots: (minutes: number, urgency: Urgency) => request<Slot[]>(`/theatres/slots?minutes=${minutes}&urgency=${urgency}`),
  bookSurgery: (s: NewSurgery) => post<Surgery>('/surgeries', s),
  tickCheck: (id: string, key: CheckKey, done: boolean) => post<Surgery>(`/surgeries/${id}/checks/${key}`, { done }),
  startSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/start`),
  finishSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/finish`),
  cancelSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/cancel`),
  bill: (patientId: string) => request<Bill>(`/billing/patients/${patientId}`),
  payAtDesk: (patientId: string, chargeIds: string[], method: PayMethod) => post<Receipt>(`/billing/patients/${patientId}/desk-payments`, { chargeIds, method }),
  money: (period: 'today' | 'month') => request<Money>(`/billing/money?period=${period}`),
  prices: () => request<Prices>('/billing/prices'),
  ambulanceBoard: () => request<AmbulanceBoard>('/ambulance/board'),
  ambulanceJob: (id: string) => request<AmbulanceJob>(`/ambulance/jobs/${id}`),
  newCall: (c: NewCall) => post<AmbulanceJob>('/ambulance/jobs', c),
  triageJob: (id: string, priority: JobPriority) => post<AmbulanceJob>(`/ambulance/jobs/${id}/triage`, { priority }),
  dispatchJob: (id: string, ambulanceId: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/dispatch`, { ambulanceId }),
  jobDestination: (id: string, destination: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/destination`, { destination }),
  jobNote: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/notes`, { text }),
  cancelJob: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/cancel`, { text }),
  passOnJob: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/pass-on`, { text }),
  acceptHandover: (id: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/accept`),
  setVanState: (id: string, state: VanState, note?: string) => post<Van>(`/ambulance/vans/${id}/state`, { state, note }),
  crewMe: () => request<CrewView>('/crew/me'),
  crewOnScene: () => post<AmbulanceJob>('/crew/job/on-scene'),
  crewLeaving: () => post<AmbulanceJob>('/crew/job/leaving'),
  crewAction: (text: string) => post<AmbulanceJob>('/crew/job/actions', { text }),
  crewVitals: (v: NewVitals) => post<AmbulanceJob>('/crew/job/vitals', v),
  crewHandover: (h: Handover) => post<AmbulanceJob>('/crew/job/handover', h),
  crewVanReady: () => post<Van>('/crew/van/ready'),
  conversations: () => request<ConversationSummary[]>('/messages'),
  unreadMessages: () => request<{ count: number }>('/messages/unread'),
  contacts: () => request<Contact[]>('/messages/contacts'),
  conversationWith: (userId: string) => post<ConversationSummary>(`/messages/with/${userId}`),
  thread: (id: string) => request<Thread>(`/messages/${id}`),
  sendMessage: (id: string, text: string) => post<ThreadItem>(`/messages/${id}`, { text }),
  startCall: (conversationId: string, video: boolean) => post<CallInfo>('/calls', { conversationId, video }),
  incomingCalls: () => request<CallInfo[]>('/calls/incoming'),
  callInfo: (id: string) => request<CallInfo>(`/calls/${id}`),
  answerCall: (id: string) => post<CallInfo>(`/calls/${id}/answer`),
  endCall: (id: string) => post<CallInfo>(`/calls/${id}/end`),
  callPass: (id: string) => post<CallPass>(`/calls/${id}/pass`),
  onlineToday: () => request<OnlineVisit[]>('/online-visits/today'),
  letIn: (appointmentId: string, video: boolean) => post<CallInfo>(`/online-visits/${appointmentId}/let-in`, { video }),
}

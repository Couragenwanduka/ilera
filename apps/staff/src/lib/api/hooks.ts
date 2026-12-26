import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './http'
import type { Handover, JobPriority, NewCall, NewVitals, VanState, PayMethod, CheckKey, NewAdmission, NewSurgery, Urgency, NewOrder, NewPrescription, NewReading, WalkIn } from './types'

// Everything on the clinic floor shares one key, so any change refreshes every list.
const FLOOR = ['floor'] as const

export const useFrontDesk = () => useQuery({ queryKey: [...FLOOR, 'desk'], queryFn: api.frontDesk })
export const useQueue = () => useQuery({ queryKey: [...FLOOR, 'queue'], queryFn: api.queue })
export const useVisit = (id: string | null) =>
  useQuery({ queryKey: [...FLOOR, 'visit', id], queryFn: () => api.visit(id!), enabled: !!id, refetchInterval: false })
export const useDoctorDay = () => useQuery({ queryKey: [...FLOOR, 'doctor-day'], queryFn: api.doctorToday })

const useFloorMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: FLOOR }) })
}

export const useCheckIn = () => useFloorMutation(api.checkIn)
export const useMarkMissed = () => useFloorMutation(api.markMissed)

// ---- Ops forecasts. They move slowly, so a minute between refreshes is plenty. ----------
export const useMissedForecast = () => useQuery({ queryKey: [...FLOOR, 'forecast', 'missed'], queryFn: api.missedForecast, refetchInterval: 60_000 })
export const useBedForecast = () => useQuery({ queryKey: ['beds', 'forecast'], queryFn: api.bedForecast, refetchInterval: 60_000 })
export const useStockForecast = () => useQuery({ queryKey: ['rx', 'forecast'], queryFn: api.stockForecast, refetchInterval: 60_000 })
// ---- Models (admin) ------------------------------------------------------------------------
const MODELS = ['models'] as const
export const useModels = () => useQuery({ queryKey: MODELS, queryFn: api.models })
const useModelsMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: MODELS }) })
}
export const useRunModels = () => useModelsMutation(api.runModels)
export const useRebuildResearch = () => useModelsMutation(api.rebuildResearch)

export const useWalkIn = () => useFloorMutation((w: WalkIn) => api.walkIn(w))
export const useRecordVitals = () => useFloorMutation(({ id, reading }: { id: string; reading: NewReading }) => api.recordVitals(id, reading))
export const useStartVisit = () => useFloorMutation(api.startVisit)
export const useFinishVisit = () => useFloorMutation(api.finishVisit)

// ---- Lab ---------------------------------------------------------------------------------
const LAB = ['lab'] as const

export const useLabTests = () => useQuery({ queryKey: [...LAB, 'tests'], queryFn: api.labTests, staleTime: Infinity, refetchInterval: false })
export const useOrders = () => useQuery({ queryKey: [...LAB, 'orders'], queryFn: api.orders })
export const useResultsToReview = () => useQuery({ queryKey: [...LAB, 'review'], queryFn: api.resultsToReview })
export const useResult = (id: string | null) =>
  useQuery({ queryKey: [...LAB, 'result', id], queryFn: () => api.result(id!), enabled: !!id, refetchInterval: false })
export const usePatientSearch = (q: string) =>
  useQuery({ queryKey: ['patient-search', q], queryFn: () => api.searchPatients(q), enabled: q.trim().length >= 2, refetchInterval: false })

const useLabMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: LAB }) })
}
export const usePlaceOrder = () => useLabMutation((o: NewOrder) => api.placeOrder(o))
export const useCancelOrder = () => useLabMutation(api.cancelOrder)
export const useSignResult = () => useLabMutation(({ id, message }: { id: string; message: string }) => api.signResult(id, message))

// ---- Pharmacy ----------------------------------------------------------------------------
const RX = ['rx'] as const

export const useMedicines = () => useQuery({ queryKey: [...RX, 'medicines'], queryFn: api.medicines })
export const usePharmacyQueue = () => useQuery({ queryKey: [...RX, 'queue'], queryFn: api.pharmacyQueue })
export const useVisitPrescriptions = (visitId: string | null) =>
  useQuery({ queryKey: [...RX, 'visit', visitId], queryFn: () => api.prescriptionsForVisit(visitId!), enabled: !!visitId })

const useRxMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: RX }) })
}
export const usePrescribe = () => useRxMutation((rx: NewPrescription) => api.prescribe(rx))
export const useCancelPrescription = () => useRxMutation(api.cancelPrescription)
export const useStartPrescription = () => useRxMutation(api.startPrescription)
export const useReadyPrescription = () => useRxMutation(api.readyPrescription)
export const useCollectPrescription = () => useRxMutation(api.collectPrescription)
export const useCountMedicine = () => useRxMutation(({ id, inStock }: { id: string; inStock: number }) => api.countMedicine(id, inStock))

// ---- Wards and theatre -------------------------------------------------------------------
const BEDS = ['beds'] as const
const THEATRE = ['theatre'] as const

export const useWards = () => useQuery({ queryKey: [...BEDS, 'wards'], queryFn: api.wards })
export const useWard = (id: string | null) => useQuery({ queryKey: [...BEDS, 'ward', id], queryFn: () => api.ward(id!), enabled: !!id })
export const useWaitingForBeds = () => useQuery({ queryKey: [...BEDS, 'waiting'], queryFn: api.waitingForBeds })
export const useMyAdmissions = () => useQuery({ queryKey: [...BEDS, 'mine'], queryFn: api.myAdmissions })
export const useAdmission = (id: string | null) =>
  useQuery({ queryKey: [...BEDS, 'admission', id], queryFn: () => api.admission(id!), enabled: !!id })
export const useTheatreDay = () => useQuery({ queryKey: [...THEATRE, 'day'], queryFn: api.theatreDay })
export const useTheatreSlots = (minutes: number, urgency: Urgency) =>
  useQuery({ queryKey: [...THEATRE, 'slots', minutes, urgency], queryFn: () => api.theatreSlots(minutes, urgency) })

const useInvalidating = <A, R>(key: readonly string[], fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: key }) })
}
export const useRequestBed = () => useInvalidating(BEDS, (a: NewAdmission) => api.requestBed(a))
export const useGiveBed = () => useInvalidating(BEDS, ({ id, bedId }: { id: string; bedId: string }) => api.giveBed(id, bedId))
export const useCancelAdmission = () => useInvalidating(BEDS, api.cancelAdmission)
export const useDischarge = () => useInvalidating(BEDS, ({ id, summary }: { id: string; summary: string }) => api.discharge(id, summary))
export const useCleanBed = () => useInvalidating(BEDS, api.cleanBed)
export const useBookSurgery = () => useInvalidating(THEATRE, (s: NewSurgery) => api.bookSurgery(s))
export const useTickCheck = () => useInvalidating(THEATRE, ({ id, key, done }: { id: string; key: CheckKey; done: boolean }) => api.tickCheck(id, key, done))
export const useStartSurgery = () => useInvalidating(THEATRE, api.startSurgery)
export const useFinishSurgery = () => useInvalidating(THEATRE, api.finishSurgery)
export const useCancelSurgery = () => useInvalidating(THEATRE, api.cancelSurgery)

// ---- Billing ------------------------------------------------------------------------------
const BILLING = ['billing'] as const

export const useBill = (patientId: string | null | undefined) =>
  useQuery({ queryKey: [...BILLING, 'bill', patientId], queryFn: () => api.bill(patientId!), enabled: !!patientId })
export const useMoney = (period: 'today' | 'month') => useQuery({ queryKey: [...BILLING, 'money', period], queryFn: () => api.money(period) })
export const usePrices = () => useQuery({ queryKey: [...BILLING, 'prices'], queryFn: api.prices, staleTime: 10 * 60_000 })
export const usePayAtDesk = () =>
  useInvalidating(BILLING, ({ patientId, chargeIds, method }: { patientId: string; chargeIds: string[]; method: PayMethod }) => api.payAtDesk(patientId, chargeIds, method))

// ---- Ambulances (polled: the control room and the van phone must stay current) ------------
const AMB = ['ambulance'] as const

export const useAmbulanceBoard = () => useQuery({ queryKey: [...AMB, 'board'], queryFn: api.ambulanceBoard, refetchInterval: 10_000 })
export const useAmbulanceJob = (id: string | null) =>
  useQuery({ queryKey: [...AMB, 'job', id], queryFn: () => api.ambulanceJob(id!), enabled: !!id, refetchInterval: 10_000 })
export const useCrewMe = () => useQuery({ queryKey: [...AMB, 'crew'], queryFn: api.crewMe, refetchInterval: 10_000 })
export const useNewCall = () => useInvalidating(AMB, (c: NewCall) => api.newCall(c))
export const useTriageJob = () => useInvalidating(AMB, ({ id, priority }: { id: string; priority: JobPriority }) => api.triageJob(id, priority))
export const useDispatchJob = () => useInvalidating(AMB, ({ id, ambulanceId }: { id: string; ambulanceId: string }) => api.dispatchJob(id, ambulanceId))
export const useJobDestination = () => useInvalidating(AMB, ({ id, destination }: { id: string; destination: string }) => api.jobDestination(id, destination))
export const useJobNote = () => useInvalidating(AMB, ({ id, text }: { id: string; text: string }) => api.jobNote(id, text))
export const useStopJob = () =>
  useInvalidating(AMB, ({ id, text, passOn }: { id: string; text: string; passOn: boolean }) => (passOn ? api.passOnJob(id, text) : api.cancelJob(id, text)))
export const useAcceptHandover = () => useInvalidating(AMB, api.acceptHandover)
export const useSetVanState = () => useInvalidating(AMB, ({ id, state, note }: { id: string; state: VanState; note?: string }) => api.setVanState(id, state, note))
export const useCrewOnScene = () => useInvalidating(AMB, api.crewOnScene)
export const useCrewLeaving = () => useInvalidating(AMB, api.crewLeaving)
export const useCrewAction = () => useInvalidating(AMB, api.crewAction)
export const useCrewVitals = () => useInvalidating(AMB, (v: NewVitals) => api.crewVitals(v))
export const useCrewHandover = () => useInvalidating(AMB, (h: Handover) => api.crewHandover(h))
export const useCrewVanReady = () => useInvalidating(AMB, api.crewVanReady)

// ---- Messages and calls ------------------------------------------------------------------
const MSG = ['messages'] as const
const CALLS = ['calls'] as const

export const useConversations = () => useQuery({ queryKey: [...MSG, 'list'], queryFn: api.conversations, refetchInterval: 8_000 })
export const useUnreadMessages = (enabled: boolean) => useQuery({ queryKey: [...MSG, 'unread'], queryFn: api.unreadMessages, enabled, refetchInterval: 15_000 })
export const useContacts = () => useQuery({ queryKey: [...MSG, 'contacts'], queryFn: api.contacts, staleTime: 5 * 60_000, refetchInterval: false })
export const useThread = (id: string | null) =>
  useQuery({ queryKey: [...MSG, 'thread', id], queryFn: () => api.thread(id!), enabled: !!id, refetchInterval: 4_000 })

const useMsgMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: MSG }) })
}
export const useConversationWith = () => useMsgMutation(api.conversationWith)
export const useSendMessage = () => useMsgMutation(({ id, text }: { id: string; text: string }) => api.sendMessage(id, text))

/** Calls ringing for me. The shell checks every 4 seconds so a call is never missed. */
export const useIncomingCalls = (enabled: boolean) =>
  useQuery({ queryKey: [...CALLS, 'incoming'], queryFn: api.incomingCalls, enabled, refetchInterval: 4_000, refetchIntervalInBackground: true })
export const useCallInfo = (id: string) => useQuery({ queryKey: [...CALLS, id], queryFn: () => api.callInfo(id), refetchInterval: 3_000 })

const useCallMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => { qc.invalidateQueries({ queryKey: CALLS }); qc.invalidateQueries({ queryKey: MSG }); qc.invalidateQueries({ queryKey: ['online'] }) } })
}
export const useStartCall = () => useCallMutation(({ conversationId, video }: { conversationId: string; video: boolean }) => api.startCall(conversationId, video))
export const useAnswerCall = () => useCallMutation(api.answerCall)
export const useEndCall = () => useCallMutation(api.endCall)

export const useOnlineToday = () => useQuery({ queryKey: ['online', 'today'], queryFn: api.onlineToday, refetchInterval: 5_000 })
export const useLetIn = () => useCallMutation(({ appointmentId, video }: { appointmentId: string; video: boolean }) => api.letIn(appointmentId, video))

// Shapes returned by the Spring Boot API (apps/api, VisitViews and StaffLogin).
export type ApiRole = 'ROLE_DOCTOR' | 'ROLE_NURSE' | 'ROLE_PHARMACIST' | 'ROLE_CREW' | 'ROLE_ADMIN'

export type StaffLoginResponse = {
  token: string
  role: ApiRole
  staff: { id: string; firstName: string; lastName: string; role: ApiRole; staffNumber: string; unit: string }
}

export type Priority = 'ROUTINE' | 'SOON' | 'FIRST'
export type VisitStatus = 'NOT_ARRIVED' | 'MISSED' | 'WAITING' | 'READY' | 'WITH_DOCTOR' | 'DONE' | 'LEFT'

export type PatientSummary = {
  id: string
  name: string
  hospitalNumber: string
  age: number | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN'
  allergies: string[]
}

export type Consciousness = 'ALERT' | 'NEW_CONFUSION' | 'VOICE' | 'PAIN' | 'UNRESPONSIVE'
export type News2Band = 'LOW' | 'LOW_MEDIUM' | 'MEDIUM' | 'HIGH'
/** The NEWS2 early-warning score, worked out by the API. score is null when it does not apply (see notFor). */
export type News2 = {
  score: number | null
  band: News2Band | null
  complete: boolean
  missing: string[]
  red: string[]
  response: string | null
  notFor: string | null
  rule: string
}

export type Reading = {
  systolic: number | null
  diastolic: number | null
  pulse: number | null
  temperature: number | null
  spo2: number | null
  respRate: number | null
  onOxygen: boolean | null
  consciousness: Consciousness | null
  weightKg: number | null
  note: string | null
  sent: boolean
  recordedAt: string
  recordedBy: string | null
  news2: News2
  previousScore: number | null
}

export type DeskRow = {
  appointmentId: string | null
  visitId: string | null
  time: string | null
  patient: PatientSummary
  doctorName: string | null
  kind: 'BOOKED' | 'WALK_IN'
  priority: Priority
  status: VisitStatus
  arrivedAt: string | null
  reason: string | null
  news2: News2 | null
}

export type QueueItem = {
  visitId: string
  patient: PatientSummary
  doctorName: string | null
  appointmentTime: string | null
  reason: string | null
  priority: Priority
  status: VisitStatus
  arrivedAt: string
  hasVitals: boolean
  news2: News2 | null
}

export type VisitDetail = {
  id: string
  patient: PatientSummary
  doctorName: string | null
  appointmentTime: string | null
  reason: string | null
  kind: 'BOOKED' | 'WALK_IN'
  priority: Priority
  status: VisitStatus
  arrivedAt: string
  seenAt: string | null
  vitals: Reading | null
}

export type DoctorDay = { doctorName: string; withYou: VisitDetail | null; upNext: DeskRow[]; visitsLeft: number }

export type NewReading = {
  systolic?: number; diastolic?: number; pulse?: number; temperature?: number
  spo2?: number; respRate?: number; onOxygen?: boolean; consciousness?: Consciousness
  weightKg?: number; note?: string; send: boolean
}

export type WalkIn = { name: string; phone?: string; reason?: string; priority: Priority }

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

// ---- Lab -------------------------------------------------------------------------------

export type LabTest = { code: string; name: string; kind: 'BLOOD' | 'URINE' | 'IMAGING' | 'HEART' | 'OTHER'; items: Array<{ label: string; unit: string | null }> }
export type OrderStatus = 'ORDERED' | 'COLLECTED' | 'RESULTED' | 'SIGNED' | 'CANCELLED'
export type LabOrder = {
  id: string; reference: string; patient: PatientSummary; testCode: string; testName: string; kind: LabTest['kind']
  priority: 'ROUTINE' | 'URGENT'; status: OrderStatus; note: string | null; orderedBy: string; orderedAt: string; resultId: string | null
}
export type Flag = 'NORMAL' | 'HIGH' | 'LOW' | 'ABNORMAL' | 'CRITICAL'
export type LabValue = { label: string; value: string; unit: string | null; range: string | null; flag: Flag; history: Array<{ at: string; value: number }> }
export type ResultSummary = { id: string; order: LabOrder; reportedAt: string; worstFlag: Flag; signed: boolean }
export type LabResult = {
  id: string; order: LabOrder; summary: string | null; reportedAt: string; reportedBy: string | null; values: LabValue[]
  worstFlag: Flag; signedAt: string | null; signedBy: string | null; patientMessage: string | null
}
export type NewOrder = { patientId: string; visitId?: string; tests: string[]; priority: 'ROUTINE' | 'URGENT'; note?: string }

// ---- Pharmacy --------------------------------------------------------------------------

export type Medicine = { id: string; name: string; strength: string; form: string; shelf: string; inStock: number; reorderLevel: number; low: boolean }
export type RxStatus = 'NEW' | 'PREPARING' | 'READY' | 'COLLECTED' | 'CANCELLED'
export type RxItem = { medicine: string; form: string; shelf: string; directions: string; quantity: number }
export type Prescription = {
  id: string; reference: string; patient: PatientSummary; dateOfBirth: string | null; visitId: string | null
  prescribedBy: string; prescribedAt: string; status: RxStatus; items: RxItem[]
  preparedBy: string | null; preparingAt: string | null; checkedBy: string | null; readyAt: string | null
  handedBy: string | null; collectedAt: string | null
}
export type PharmacyQueue = { fresh: Prescription[]; preparing: Prescription[]; ready: Prescription[] }
export type NewPrescription = { patientId: string; visitId?: string; items: Array<{ medicineId: string; directions: string; quantity: number }> }

// ---- Wards and theatre -----------------------------------------------------------------

export type WardSummary = { id: string; code: string; name: string; beds: number; occupied: number; cleaning: number; free: number; closed: number }
export type BedState = 'FREE' | 'OCCUPIED' | 'CLEANING' | 'CLOSED'
export type Stay = { admissionId: string; patient: PatientSummary; reason: string; carePlan: string[]; doctor: string; admittedAt: string; day: number }
export type BedView = { id: string; label: string; state: BedState; stay: Stay | null }
export type WardDetail = { ward: WardSummary; beds: BedView[] }
export type AdmissionStatus = 'REQUESTED' | 'ADMITTED' | 'DISCHARGED' | 'CANCELLED'
export type Admission = {
  id: string; patient: PatientSummary; wardId: string; ward: string; bed: string | null; status: AdmissionStatus
  reason: string; carePlan: string[]; requestedBy: string; requestedAt: string; bedGivenBy: string | null
  admittedAt: string | null; day: number; dischargedBy: string | null; dischargedAt: string | null
  dischargeSummary: string | null; freeBeds: Array<{ id: string; label: string }>
}
export type NewAdmission = { patientId: string; visitId?: string; wardId: string; reason: string; carePlan: string[]; expectedDischarge?: string }

// ---- Ops forecasts: plain counts from past records, each with how it was worked out --------
export type StockStatus = 'ORDER_NOW' | 'ORDER_SOON' | 'OK' | 'NO_RECENT_USE' | 'NOT_ENOUGH_HISTORY'
export type StockLine = {
  medicineId: string; name: string; strength: string; form: string; inStock: number; reorderLevel: number
  usedLast28Days: number; perDay: number | null; daysLeft: number | null; runsOutOn: string | null; status: StockStatus
}
export type StockForecast = { medicines: StockLine[]; basis: string }
export type BedDay = { date: string; inUse: number; free: number }
export type WardOutlook = {
  wardId: string; name: string; beds: number; inUse: number; waiting: number; days: BedDay[]
  fromDoctor: number; fromHistory: number; unknown: number; usualStayDays: number | null
}
export type BedForecast = { wards: WardOutlook[]; basis: string }
export type ForecastBooking = {
  appointmentId: string; date: string; time: string; patientId: string; patient: string; hospitalNumber: string
  doctor: string; missedBefore: number; keptBefore: number; chance: number | null; remind: boolean
}
export type MissedForecast = { bookings: ForecastBooking[]; usualRate: number | null; bookingsInHistory: number; basis: string }

export type CheckKey = 'CONSENT' | 'FASTING' | 'BLOOD' | 'ALLERGY_BAND' | 'ANAESTHETIST' | 'SITE_MARKED'
export type Urgency = 'TODAY' | 'WEEK' | 'PLANNED'
export type SurgeryStatus = 'BOOKED' | 'IN_THEATRE' | 'DONE' | 'CANCELLED'
export type Surgery = {
  id: string; patient: PatientSummary; procedure: string; urgency: Urgency; theatreId: string; theatre: string
  startsAt: string; endsAt: string; surgeon: string; status: SurgeryStatus
  checks: Array<{ key: CheckKey; done: boolean; doneBy: string | null; doneAt: string | null }>
  startedAt: string | null; finishedAt: string | null
}
export type TheatreDay = { date: string; theatres: Array<{ id: string; name: string }>; surgeries: Surgery[] }
export type Slot = { theatreId: string; theatre: string; startsAt: string }
export type NewSurgery = { patientId: string; procedure: string; minutes: number; urgency: Urgency; theatreId: string; startsAt: string }

// ---- Billing (money is in kobo; show it with kobo() from format) ---------------------------
export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR'
export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK'
export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string }
export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }
export type Bill = { patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean }
export type Receipt = { receipt: string; reference: string; patientName: string; hospitalNumber: string | null; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; lines: BillLine[] }
export type Money = {
  period: 'today' | 'month'; takenKobo: number; owedKobo: number; payments: number; needsReview: number
  takenByKind: Partial<Record<ChargeKind, number>>; takenByMethod: Partial<Record<PayMethod, number>>; owedByKind: Partial<Record<ChargeKind, number>>
}
export type Prices = { bedNight: Record<string, number>; theatreHour: number; clinicVisit: number; lab: Record<string, number> }

// ---- Ambulances -----------------------------------------------------------------------------
export type VanState = 'AVAILABLE' | 'ON_JOB' | 'CLEANING' | 'OFF_ROAD'
export type JobPriority = 'RED' | 'AMBER' | 'GREEN'
export type JobStatus = 'NEW' | 'DISPATCHED' | 'ON_SCENE' | 'TRANSPORTING' | 'AT_HOSPITAL' | 'CLOSED' | 'CANCELLED' | 'PASSED_ON'
export type Van = { id: string; callSign: string; state: VanState; note: string | null; crew: string[]; jobReference: string | null }
export type JobEvent = { id: number; at: string; by: string | null; kind: 'STATUS' | 'ACTION' | 'VITALS' | 'NOTE'; text: string; pulse: number | null; bpSys: number | null; bpDia: number | null; spo2: number | null; respRate: number | null }
export type Handover = { mechanism: string; injuries: string; signs: string; treatment: string }
export type AmbulanceJob = {
  id: string; reference: string; source: 'CALL' | 'APP'; priority: JobPriority | null; status: JobStatus; complaint: string
  patientId: string | null; patientName: string | null; hospitalNumber: string | null; allergies: string[]; patientDescription: string | null
  callerName: string | null; callerPhone: string | null; locationText: string; latitude: number | null; longitude: number | null
  destination: string; van: string | null; crew: string[]; createdAt: string; dispatchedAt: string | null; onSceneAt: string | null
  transportingAt: string | null; atHospitalAt: string | null; closedAt: string | null; closeReason: string | null
  handover: Handover | null; acceptedBy: string | null; events: JobEvent[]
}
export type AmbulanceBoard = { vans: Van[]; live: AmbulanceJob[]; recent: AmbulanceJob[] }
export type CrewView = { van: Van; job: AmbulanceJob | null }
export type NewCall = { priority: JobPriority; complaint: string; patientDescription?: string; callerName?: string; callerPhone?: string; locationText: string }
export type NewVitals = { pulse?: number; bpSys?: number; bpDia?: number; spo2?: number; respRate?: number }

// ---- Messages and calls ------------------------------------------------------------------
export type Contact = { id: string; name: string; role: string; sub: string }
export type ConversationSummary = {
  id: string; kind: 'STAFF' | 'PATIENT'; with: Contact | null
  last: { text: string; at: string; mine: boolean } | null; unread: number; openCallId: string | null
}
export type CallStatus = 'RINGING' | 'LIVE' | 'ENDED' | 'MISSED' | 'DECLINED'
export type ThreadItem = {
  type: 'MESSAGE' | 'CALL'; id: number; callId: string | null; mine: boolean; text: string | null; at: string
  callStatus: CallStatus | null; video: boolean | null; seconds: number | null
}
export type Thread = { conversation: ConversationSummary; items: ThreadItem[] }
export type CallInfo = {
  id: string; status: CallStatus; video: boolean; startedByMe: boolean; with: Contact | null
  conversationId: string | null; appointmentId: string | null; createdAt: string; answeredAt: string | null; endedAt: string | null
}
export type CallPass = { token: string; url: string; expiresAt: string }
export type OnlineVisit = {
  appointmentId: string; time: string; patient: Contact | null; reason: string | null; status: string; waiting: boolean; call: CallInfo | null
}

// ---- Phase 3: models and the de-identified copy --------------------------------------------
export type ModelCard = {
  model: string; version: string; name: string; kind: string; mode: 'LIVE' | 'SHADOW'; what: string; measuredBy: string; limits: string
}
export type ModelLine = { label: string; value: string }
export type ModelReport = { card: ModelCard; logged: number; measured: number; lines: ModelLine[] }
export type ResearchBuild = { builtAt: string; patients: number; leftOut: number; appointments: number; readings: number; stays: number }
export type MlModel = { version: string; data: string; metrics: { brier?: number; ruleBrier?: number; auc?: number; news2Auc?: number; testAdmitted?: number } }
export type MlStatus = { state: 'OFF' | 'DOWN' | 'UP'; missed: MlModel | null; deterioration: MlModel | null }
export type ModelsOverview = { models: ModelReport[]; research: ResearchBuild | null; ml: MlStatus }
export type ModelRun = { logged: number; outcomes: number }

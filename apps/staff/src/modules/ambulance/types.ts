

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

export type Scene = {
  jobId: string; job: string; van: string; holding: boolean; reason: string | null; heldAt: string | null; clearedAt: string | null
  sosAt: string | null; sosBy: string | null; sosSeenBy: string | null; sosSeenAt: string | null
}
export type Hospital = { id: string; name: string; phone: string | null; offers: string; note: string | null; active: boolean }
export type NewHospital = Omit<Hospital, 'id'>

export type Destinations = {
  us: string; ourBeds: Array<{ ward: string; free: number; beds: number }>
  others: Array<{ id: string; name: string; phone: string | null; offers: string | null; note: string | null; active: boolean }>
}
export type Leg = { key: string; label: string; from: string | null; to: string | null; minutes: number | null }
export type LessonKind = 'LOST' | 'RIGHT'
export type Lesson = {
  id: string; kind: LessonKind; minutes: number | null; what: string; action: string | null; doneBy: string | null; doneAt: string | null
  writtenBy: string | null; writtenAt: string
}
export type LookBack = {
  jobId: string; reference: string; complaint: string; destination: string | null; legs: Leg[]; totalMinutes: number | null; lost: Lesson[]; right: Lesson[]
}
export type NewLesson = { kind: LessonKind; minutes?: number; what: string; action?: string }

export type CrewMember = { staffId: string; name: string; staffNumber: string; vanId: string | null; van: string | null; onShiftNow: boolean }
export type Shift = 'DAY' | 'NIGHT'
/** shifts: date (YYYY-MM-DD) to the shift; a missing day is off. */
export type Rota = {
  days: string[]; dayShift: string; nightShift: string
  crew: Array<{ staffId: string; name: string; van: string | null; shifts: Record<string, Shift> }>
}
export type TripKind = 'HOME' | 'TRANSFER' | 'TEST'
export type TripStatus = 'REQUESTED' | 'CONFIRMED' | 'DONE' | 'CANCELLED'
export type PlannedTrip = {
  id: string; reference: string; patientId: string; patient: string; kind: TripKind; pickupAt: string; fromPlace: string; toPlace: string
  andBack: boolean; needs: string | null; status: TripStatus; van: string | null; confirmedAt: string | null; doneAt: string | null
  cancelledAt: string | null; cancelReason: string | null; createdAt: string
}

/** The road to where the van is going. km and minutes are null when the map cannot say; problem says why. */
export type JobRoute = { km: number | null; minutes: number | null; workedOutAt: string | null; problem: string | null; directions: string | null }

export type MapConfig = { browserKey: string | null; hospitalLat: number | null; hospitalLng: number | null }

export type AmbulancePrice = { baseKobo: number; perKmKobo: number; updatedAt: string }

/** Where a job's fee stands: worked out after the handover, never before. */
export type JobFee = { state: 'PENDING' | 'CHARGED' | 'NO_PRICE' | 'NO_DISTANCE' | 'NO_PATIENT' | null; kobo: number | null; km: number | null }

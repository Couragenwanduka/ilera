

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

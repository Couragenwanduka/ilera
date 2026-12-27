import type { News2 } from '@/modules/visits'
import type { PatientSummary } from '@/modules/records'

export type Colour = 'RED' | 'AMBER' | 'GREEN'
export type ArrivedBy = 'WALKED_IN' | 'FAMILY' | 'TAXI' | 'AMBULANCE' | 'POLICE' | 'PARTNER'
export type Outcome = 'THEATRE' | 'ADMITTED' | 'HOME' | 'REFERRED' | 'DIED' | 'LEFT'

export type CaseLine = { id: string; reference: string; who: string; complaint: string; colour: Colour; bay: string | null; minutesIn: number; seen: boolean; lastNews2: number | null }
export type BayLine = { code: string; label: string; occupant: CaseLine | null }
export type Incoming = {
  kind: 'PARTNER' | 'AMBULANCE' | string; id: string; from: string; what: string; people: number; reds: number; ambers: number; greens: number
  expectedAt: string | null; seen: boolean
}
export type ErBoard = { bays: BayLine[]; waiting: CaseLine[]; incoming: Incoming[] }

export type ErReading = {
  id: string; at: string; systolic: number | null; diastolic: number | null; pulse: number | null; temperature: number | null
  spo2: number | null; respRate: number | null; onOxygen: boolean | null; consciousness: string | null; recordedBy: string | null; news2: News2
}
export type PageStep = { key: string; label: string; afterSeconds: number; dueAt: string | null; state: string; wards: string[] }
export type PageView = {
  id: string; caseId: string; doctorId: string; doctor: string | null; place: string; summary: string; pagedBy: string | null; pagedAt: string
  answer: 'COMING' | 'CANT' | null; answeredAt: string | null; passedTo: string | null; passedToDoctor: string | null; closedAt: string | null
  speakerWords: string | null; steps: PageStep[]
}
export type ErCase = {
  id: string; reference: string; patient: PatientSummary | null; description: string | null; complaint: string; arrivedBy: ArrivedBy; colour: Colour
  weaponWound: boolean; bay: string | null; ambulanceJobId: string | null; status: 'OPEN' | 'CLOSED' | string; outcome: Outcome | null; outcomeNote: string | null
  arrivedAt: string; minutesIn: number; startedBy: string | null; seenBy: string | null; seenAt: string | null; closedBy: string | null; closedAt: string | null
  readings: ErReading[]; events: Array<{ at: string; by: string | null; text: string }>; pages: PageView[]
}
export type NewCase = {
  patientId?: string; description?: string; complaint: string; arrivedBy: ArrivedBy; colour: Colour; weaponWound: boolean; bay?: string; ambulanceJobId?: string
}
export type DoctorLine = { id: string; firstName: string; lastName: string; department: string }

export type NoticeWhat = 'ROAD_CRASH' | 'FALL' | 'FIRE' | 'ASSAULT' | 'OTHER'
export type LinkCheck = { partner: string; erLine: string | null }
export type NewNotice = { what: NoticeWhat; reds: number; ambers: number; greens: number; etaMinutes: number; note?: string }

export type Voice = 'GENERATED' | 'RECORDED'
export type AlertSettings = {
  callAfter: number; speakerAfter: number; nextAfter: number; quietFrom: string; quietTo: string; voice: Voice; languages: string[]
  listedWith112: boolean; wards: Array<{ wardId: string; name: string; quietAtNight: boolean }>; updatedBy: string | null; updatedAt: string | null
}
export type NewAlertSettings = Omit<AlertSettings, 'wards' | 'updatedBy' | 'updatedAt'> & { quietWards: string[] }
export type Partner = { id: string; name: string; kind: string; code: string; active: boolean; thisMonth: number; createdAt: string }
export type PartnerNotice = {
  id: string; partner: string; what: string; reds: number; ambers: number; greens: number; etaMinutes: number; note: string | null
  sentAt: string; expectedAt: string; seenBy: string | null; seenAt: string | null
}
export type PartnerOverview = { partners: Partner[]; recent: PartnerNotice[]; erLine: string | null; listedWith112: boolean }

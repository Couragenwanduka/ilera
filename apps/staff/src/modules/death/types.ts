import type { PatientSummary } from '@/modules/records'

export type Kin = { name: string; relationship: string | null; phoneEnd: string | null }
export type Prepare = {
  patient: PatientSummary | null; description: string | null; ward: string | null; bed: string | null; admittedAt: string | null
  nextOfKin: Kin | null; surgeryInLast24Hours: boolean; weaponWound: boolean; whenSigned: string[]
}
export type ToldHow = 'IN_PERSON' | 'CALL'
export type NewDeath = {
  patientId?: string; erCaseId?: string; diedAt: string; checkedWith: string; cause: string; needsPolice: boolean
  familyToldAt: string; familyToldHow: ToldHow; familyToldWho: string; burialToday: boolean
}
export type Step = { key: string; label: string; state: 'DONE' | 'WAITING' | 'NOT_NEEDED' | string; detail: string | null }
export type Belonging = { id: string; item: string; countedBy: string | null; secondBy: string | null; countedAt: string }
export type BillTalk = 'AFTER' | 'PLAN' | 'WAIVE_ASK'
export type IdKind = 'NIN' | 'PASSPORT' | 'DRIVERS' | 'VOTERS' | 'OTHER'
export type Release = {
  steps: Step[]; ready: boolean; kinName: string | null; kinRelation: string | null; idKind: string | null; idCheckedBy: string | null
  idCheckedAt: string | null; formSignedAt: string | null; formWitness: string | null; billTalk: BillTalk | null; billLeftKobo: number | null
  releasedTo: string | null; releasedBy: string | null; releasedAt: string | null; belongings: Belonging[]
}
export type DeathView = {
  id: string; reference: string; patient: PatientSummary | null; description: string | null; ward: string | null; bed: string | null
  diedAt: string; confirmedBy: string | null; checkedWith: string | null; cause: string | null; needsPolice: boolean
  familyToldAt: string | null; familyToldHow: string | null; familyToldWho: string | null; burialToday: boolean; signedAt: string
  mortuaryAt: string | null; policeClearedAt: string | null; policeReference: string | null; release: Release | null
  /** The call to the family the morning after: when it is due, and who made it. */
  familyCallDueAt: string; familyCalledAt: string | null; familyCalledBy: string | null; familyCallNote: string | null
}
export type DeathLine = {
  id: string; reference: string; who: string; hospitalNumber: string | null; diedAt: string; burialToday: boolean
  needsPolice: boolean; policeCleared: boolean; inMortuary: boolean; released: boolean; familyCallDue: boolean
}
export type Colleague = { id: string; name: string; role: 'DOCTOR' | 'NURSE' | 'ADMIN' | string }

export type CertManner = 'NATURAL' | 'ACCIDENT' | 'SELF_HARM' | 'ASSAULT' | 'PENDING_INVESTIGATION' | 'UNDETERMINED'
export type CertAutopsy = 'NO' | 'PLANNED' | 'DONE'
export type CertPregnancy = 'NOT_PREGNANT' | 'PREGNANT' | 'WITHIN_42_DAYS' | 'UNKNOWN'
export type CertCause = { condition: string; interval: string | null }
/** The sample certificate. chain and otherConditions are null for anyone but doctors and nurses. */
export type Certificate = {
  number: string; chain: CertCause[] | null; otherConditions: string | null; manner: CertManner; autopsy: CertAutopsy
  pregnancy: CertPregnancy | null; doctorName: string; mdcnNumber: string; certifiedAt: string
}
export type NewCertificate = {
  a: CertCause; b?: CertCause; c?: CertCause; d?: CertCause; otherConditions?: string
  manner: CertManner; autopsy: CertAutopsy; pregnancy?: CertPregnancy; mdcnNumber: string
}

import type { PatientSummary } from '../types'

const SEX: Record<PatientSummary['gender'], string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', UNKNOWN: 'Not recorded' }

/** "29 · Male · PT-01177" */
export const patientLine = (p: PatientSummary) => [p.age == null ? null : String(p.age), SEX[p.gender]].filter(Boolean).join(' · ')

import { useState } from 'react'
import type { PatientSummary } from '../types'
import { useDoctorDay } from '@/modules/visits'

/** The patient a doctor's form is for: one of today's patients, or anyone found by name or number. */
export const usePickedPatient = (initialId: string | null) => {
  const day = useDoctorDay()
  const today: PatientSummary[] = [
    ...(day.data?.withYou ? [day.data.withYou.patient] : []),
    ...(day.data?.upNext.map((u) => u.patient) ?? []),
  ].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i)
  const [who, setWho] = useState<PatientSummary | null>(null)
  const patient = who ?? today.find((p) => p.id === initialId) ?? today[0] ?? null
  return { patient, setPatient: setWho, today }
}

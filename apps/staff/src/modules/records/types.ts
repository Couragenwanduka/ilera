

export type PatientSummary = {
  id: string
  name: string
  hospitalNumber: string
  age: number | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN'
  allergies: string[]
}

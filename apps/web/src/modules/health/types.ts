export type Dose = { time: string; taken: boolean }
export type MyMedicine = {
  itemId: string; prescription: string; name: string; strength: string; form: string; directions: string; quantity: number
  doctor: string | null; prescribedAt: string; status: 'NEW' | 'PREPARING' | 'READY' | 'COLLECTED'; today: Dose[]
}
export type Medicines = { today: string; taken: number; total: number; medicines: MyMedicine[]; pharmacyLine: string | null }

export type ConsentForm = {
  surgeryId: string; procedure: string; startsAt: string; theatre: string; surgeon: string | null
  whatHappens: string; why: string; risks: string; ifNo: string; withNurse: string | null; nurseHereNow: boolean
  signedAt: string | null; questions: ConsentQuestion[]
}

export type Flag = 'NORMAL' | 'HIGH' | 'LOW' | 'ABNORMAL' | 'CRITICAL'
export type ResultValue = { label: string; value: string; unit: string | null; range: string | null; flag: Flag }
export type MyResult = {
  id: string; reference: string; testName: string; kind: string; reportedAt: string; signedAt: string | null
  signedBy: string | null; message: string | null; values: ResultValue[]
}

export type ConsentQuestion = { id: string; text: string; askedAt: string; answer: string | null; answeredBy: string | null; answeredAt: string | null }

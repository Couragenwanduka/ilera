// Made-up data for the screens that have no backend yet. One patient,
// Chiamaka Eze, and her family, so every screen tells the same story.
// When an endpoint exists, move that screen to lib/api like booking.

export const HOSPITAL = { name: 'Obioma Specialist Hospital', city: 'Enugu', pharmacyLine: '0800 000 3344', supportLine: '0800 000 1122', emergencyLine: '112', ussd: '*1122#' }
export const HMO = 'Kpakpando Health'
export const PATIENT_NO = 'PT-00482'

export type Result = {
  id: string
  title: string
  date: string
  isNew: boolean
  verdict: 'fine' | 'watch' | 'act'
  verdictText: string
  rows: Array<{ name: string; value: string; unit: string; healthy: string; flag: 'ok' | 'high' | 'low' }>
  doctor: string
  note: string
}

export const RESULTS: Result[] = [
  {
    id: 'r-chol', title: 'Cholesterol', date: '9 Jan', isNew: true, verdict: 'watch', verdictText: 'A little high',
    rows: [
      { name: 'Total', value: '5.9', unit: 'mmol/L', healthy: 'Healthy: under 5.2', flag: 'high' },
      { name: 'LDL, "bad"', value: '3.8', unit: 'mmol/L', healthy: 'Healthy: under 3.0', flag: 'high' },
      { name: 'HDL, "good"', value: '1.4', unit: 'mmol/L', healthy: 'Healthy: over 1.0', flag: 'ok' },
    ],
    doctor: 'Dr Okafor', note: "Nothing to worry about yet. Less fried food, and we'll check again in 3 months.",
  },
  {
    id: 'r-sugar', title: 'Blood sugar', date: '9 Jan', isNew: false, verdict: 'fine', verdictText: 'Normal',
    rows: [{ name: 'Fasting sugar', value: '5.1', unit: 'mmol/L', healthy: 'Healthy: 3.9 to 5.5', flag: 'ok' }],
    doctor: 'Dr Okafor', note: 'All good. No change needed.',
  },
  {
    id: 'r-bp', title: 'Blood pressure', date: '12 Dec', isNew: false, verdict: 'watch', verdictText: 'Slightly high',
    rows: [{ name: 'Blood pressure', value: '142/91', unit: 'mmHg', healthy: 'Healthy: under 130/85', flag: 'high' }],
    doctor: 'Dr Okafor', note: 'Keep taking amlodipine every morning. We check again at your next visit.',
  },
]

export type Dose = { id: string; name: string; time: string; how: string }
export const DOSES: Dose[] = [
  { id: 'amlo', name: 'Amlodipine 10 mg', time: '08:00', how: '1 tablet, with water' },
  { id: 'ator', name: 'Atorvastatin 20 mg', time: '21:00', how: '1 tablet, at night' },
]
export const REFILL = { rx: 'RX-3381', where: 'Pharmacy, ground floor', paid: '₦1,500 paid, HMO paid ₦3,000', days: 30, streak: 7 }

export type BillItem = { id: string; name: string; sub: string; full: number; hmo: number; hmoText: string }
export const BILL_DUE: BillItem[] = [
  { id: 'ecg', name: 'ECG and blood sugar test', sub: 'Ordered by Dr Okafor today, 10:52 · lab, ground floor', full: 12500, hmo: 0, hmoText: 'Not covered by your HMO' },
  { id: 'rx', name: 'Medicines, RX-3381', sub: 'Amlodipine 10 mg and atorvastatin 20 mg · 30 days', full: 4500, hmo: 3000, hmoText: `${HMO} pays ₦3,000 of ₦4,500` },
]
export const BILL_PAID = [
  { id: 'p-visit', name: 'Visit, Dr Okafor', sub: 'Paid 12 Jan, when booking', amount: 15000, receipt: 'RC-20877' },
  { id: 'p-chol', name: 'Cholesterol test', sub: 'Paid 8 Jan', amount: 8000, receipt: 'RC-20811' },
]

export type FamilyMember = { id: string; name: string; relation: string; initials: string; status?: { kind: 'stay' | 'ambulance'; text: string } }
export const FAMILY: FamilyMember[] = [
  { id: 'mama', name: 'Mama Ngozi', relation: 'Mother', initials: 'NE', status: { kind: 'stay', text: 'In hospital · Ward 2, bed 4 · day 3' } },
  { id: 'papa', name: 'Papa Obinna', relation: 'Father', initials: 'OE', status: { kind: 'ambulance', text: 'Ambulance on the way · AMB-2' } },
  { id: 'ada', name: 'Ada', relation: 'Daughter, 6', initials: 'AE' },
]

export const STAY = {
  member: 'mama', place: 'Ward 2, bed 4', day: 3, deposit: 150000,
  nurse: { name: 'Nurse Funke', time: '10:30', note: 'Stable today. We are watching her pulse closely and the doctor sees her at 12:00.' },
  days: [
    { label: '12 Jan', lines: [['Admission and first tests', 32000], ['Bed, first night', 25000], ['Medicines', 4200]] as const },
    { label: '13 Jan', lines: [['Bed, night 2', 25000], ['Heart scan', 18000], ['Medicines', 3800]] as const },
    { label: 'Today', lines: [['Bed, night 3', 25000], ['Blood test', 6500], ['Medicines so far', 1400]] as const },
  ],
  topUps: [25000, 50000, 100000],
}

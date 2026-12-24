// Made-up people and numbers for the doctor demo. Nothing here is real.
// The same people appear in the patient app (Chiamaka, her doctor Dr Okafor, Nurse Funke).

export const HOSPITAL = 'Obioma Specialist Hospital'
export const HMO = 'Kpakpando Health'

export type Tone = 'alarm' | 'kola' | 'safe' | 'muted' | 'indigo'
export type Patient = {
  id: string; name: string; first: string; ini: string; age: number; sex: 'F' | 'M'; no: string
  concern: string; next: string; reads: string; flag?: { text: string; tone: Tone }
  bp: number[]; groups: Array<'today' | 'admitted' | 'online' | 'look'>; allergy?: string
}

export const PATIENTS: Patient[] = [
  { id: 'chiamaka', name: 'Chiamaka Eze', first: 'Chiamaka', ini: 'CE', age: 34, sex: 'F', no: 'PT-00482', concern: 'High blood pressure', next: 'Today 10:30', reads: 'Igbo', bp: [142, 138, 128, 134], groups: ['today', 'look'] },
  { id: 'bola', name: 'Bola Adeyemi', first: 'Bola', ini: 'BA', age: 29, sex: 'M', no: 'PT-01177', concern: 'Cough, 2 weeks', next: 'Today 11:00', reads: 'English', flag: { text: '! Penicillin', tone: 'alarm' }, allergy: 'Penicillin', bp: [118, 120, 116, 119], groups: ['today'] },
  { id: 'ibrahim', name: 'Ibrahim Musa', first: 'Ibrahim', ini: 'IM', age: 58, sex: 'M', no: 'PT-00231', concern: 'Diabetes, heart', next: 'Today 11:30', reads: 'Hausa', flag: { text: 'May not come', tone: 'kola' }, bp: [148, 152, 150, 156], groups: ['today', 'look'] },
  { id: 'aisha', name: 'Aisha Bello', first: 'Aisha', ini: 'AB', age: 41, sex: 'F', no: 'PT-00904', concern: 'Palpitations', next: 'Today 12:00 · online', reads: 'Hausa', bp: [126, 124, 130, 128], groups: ['today', 'online'] },
  { id: 'halima', name: 'Halima Yusuf', first: 'Halima', ini: 'HY', age: 63, sex: 'F', no: 'PT-00117', concern: 'Heart failure', next: 'Ward 2, bed 4', reads: 'Hausa', flag: { text: 'Admitted', tone: 'indigo' }, bp: [150, 146, 140, 136], groups: ['admitted', 'look'] },
  { id: 'emeka', name: 'Emeka Nwosu', first: 'Emeka', ini: 'EN', age: 58, sex: 'M', no: 'PT-00655', concern: 'After heart attack', next: 'Ward 2, bed 1', reads: 'Igbo', flag: { text: 'Admitted', tone: 'indigo' }, bp: [132, 128, 126, 124], groups: ['admitted'] },
  { id: 'yemi', name: 'Yemi Ogunleye', first: 'Yemi', ini: 'YO', age: 25, sex: 'F', no: 'PT-01302', concern: 'Chest pain, new', next: 'Today 14:30 · online', reads: 'Yoruba', flag: { text: 'New', tone: 'safe' }, bp: [122], groups: ['today', 'online', 'look'] },
  { id: 'rukayat', name: 'Rukayat Sule', first: 'Rukayat', ini: 'RS', age: 52, sex: 'F', no: 'PT-00788', concern: 'Fast, uneven heartbeat', next: 'Ward 2, bed 3 · going home', reads: 'Yoruba', flag: { text: 'Admitted', tone: 'indigo' }, bp: [138, 130, 126, 122], groups: ['admitted'] },
]
export const patient = (id?: string) => PATIENTS.find((p) => p.id === id)

// Your day, 08:00 to 17:00. `h` is the start hour, `len` the length in hours.
export type Slot = { name: string; h: number; len: number; state: 'done' | 'now' | 'next' | 'online' | 'look' | 'break' | 'ward'; id?: string }
export const DAY: Slot[] = [
  { name: 'Ward round · Ward 2', h: 8, len: 1, state: 'ward' },
  { name: 'Ngozi', h: 9, len: 0.5, state: 'done' },
  { name: 'Tunde', h: 9.5, len: 0.5, state: 'done' },
  { name: 'Funmi', h: 10, len: 0.25, state: 'done' },
  { name: 'Halima', h: 10.25, len: 0.25, state: 'done' },
  { name: 'Chiamaka', h: 10.5, len: 0.5, state: 'now', id: 'chiamaka' },
  { name: '! Bola', h: 11, len: 0.5, state: 'look', id: 'bola' },
  { name: 'Ibrahim', h: 11.5, len: 0.5, state: 'next', id: 'ibrahim' },
  { name: 'Aisha', h: 12, len: 0.5, state: 'online', id: 'aisha' },
  { name: 'Lunch', h: 13, len: 1, state: 'break' },
  { name: 'Kelechi', h: 14, len: 0.5, state: 'next' },
  { name: 'Yemi', h: 14.5, len: 0.5, state: 'online', id: 'yemi' },
  { name: 'Emeka', h: 15, len: 0.5, state: 'next', id: 'emeka' },
]

export const VITALS = [
  { label: 'BP', value: '134/86', note: '↑ above target', warn: true },
  { label: 'Pulse', value: '74', note: 'steady' },
  { label: 'Temp', value: '36.8', unit: '°C', note: 'normal' },
  { label: 'Oxygen', value: '98%', note: 'normal' },
]

export type Result = {
  id: string; patientId: string; kind: string; title: string; date: string; ref: string; verdict: string; tone: Tone
  values: Array<{ label: string; value: string; range: string; high?: boolean }>; trend?: { label: string; values: number[]; limit: number }
  message: string
}
export const RESULTS: Result[] = [
  {
    id: 'r1', patientId: 'chiamaka', kind: 'Blood test', title: 'Cholesterol panel', date: '9 Dec', ref: 'LAB-22091', verdict: 'A little high', tone: 'kola',
    values: [{ label: 'Total', value: '5.9', range: 'Healthy under 5.2', high: true }, { label: 'LDL', value: '3.8', range: 'Healthy under 3.0', high: true }, { label: 'HDL', value: '1.4', range: 'Healthy over 1.2' }],
    trend: { label: 'LDL, last 3 tests', values: [4.4, 4.1, 3.8], limit: 3 },
    message: 'Your cholesterol is a little high. This is common and we can bring it down. Keep taking atorvastatin every night, and we will check again in 3 months.',
  },
  {
    id: 'r2', patientId: 'halima', kind: 'Blood test', title: 'HbA1c', date: '8 Dec', ref: 'LAB-22077', verdict: 'High · 8.1%', tone: 'alarm',
    values: [{ label: 'HbA1c', value: '8.1%', range: 'Target under 7%', high: true }],
    trend: { label: 'HbA1c, last 3 tests', values: [7.2, 7.6, 8.1], limit: 7 },
    message: 'Your blood sugar has been high over the last 3 months. We will change your diabetes medicine while you are on the ward, and the nurse will explain the new one.',
  },
  {
    id: 'r3', patientId: 'bola', kind: 'Chest X-ray', title: 'Chest X-ray', date: '8 Dec', ref: 'RAD-1043', verdict: 'Normal', tone: 'safe',
    values: [{ label: 'Lungs', value: 'Clear', range: 'No shadow or fluid' }, { label: 'Heart size', value: 'Normal', range: '' }],
    message: 'Your chest X-ray is normal. The cough should settle with the medicine. Come back if it lasts another 2 weeks or you cough up blood.',
  },
]

export type Order = { id: string; patient: string; what: string; type: 'Test' | 'Medicine'; progress: string; tone: Tone }
export const ORDERS: Order[] = [
  { id: 'o1', patient: 'Chiamaka Eze', what: 'Lipid panel', type: 'Test', progress: 'Ready', tone: 'safe' },
  { id: 'o2', patient: 'Halima Yusuf', what: 'HbA1c', type: 'Test', progress: 'Ready', tone: 'safe' },
  { id: 'o3', patient: 'Bola Adeyemi', what: 'Amoxicillin 500 mg', type: 'Medicine', progress: 'On hold · allergy', tone: 'alarm' },
  { id: 'o4', patient: 'Bola Adeyemi', what: 'Chest X-ray', type: 'Test', progress: 'Ready', tone: 'safe' },
  { id: 'o5', patient: 'Ibrahim Musa', what: 'Kidney function', type: 'Test', progress: 'Sample taken', tone: 'indigo' },
  { id: 'o6', patient: 'Chiamaka Eze', what: 'Amlodipine 10 mg', type: 'Medicine', progress: 'With pharmacy', tone: 'indigo' },
]
export const TESTS = ['Full blood count', 'Kidney function', 'Lipid panel', 'HbA1c', 'ECG', 'Echo', 'Chest X-ray', 'Urine test']

export type Referral = { id: string; ini: string; name: string; clinic: string; why: string; when: string; urgent?: boolean; stage: 'sent' | 'accepted' | 'booked' | 'seen' }
export const REFERRALS: Referral[] = [
  { id: 'f1', ini: 'HY', name: 'Halima Yusuf', clinic: 'Kidney clinic', why: 'Kidney function going down', when: 'Sent 2 days ago', stage: 'sent' },
  { id: 'f2', ini: 'KO', name: 'Kelechi Okonkwo', clinic: 'Chest clinic', why: 'Cough and chest tightness', when: 'Sent today', urgent: true, stage: 'sent' },
  { id: 'f3', ini: 'EN', name: 'Emeka Nwosu', clinic: 'Heart rehab', why: 'After heart attack, 6 weeks', when: 'Accepted by Dr Bello', stage: 'accepted' },
  { id: 'f4', ini: 'IM', name: 'Ibrahim Musa', clinic: 'Eye clinic', why: 'Diabetes eye check', when: 'Mon · 09:00', stage: 'booked' },
  { id: 'f5', ini: 'FA', name: 'Funmi Adebayo', clinic: 'Diet and nutrition', why: 'Weight and blood sugar', when: 'Wed · online', stage: 'booked' },
  { id: 'f6', ini: 'NO', name: 'Ngozi Obi', clinic: 'Kidney clinic', why: 'Letter: keep current medicine', when: 'Letter back', stage: 'seen' },
]
export const CLINICS = ['Kidney clinic', 'Chest clinic', 'Heart rehab', 'Eye clinic', 'Diet and nutrition', 'Surgery']

export type Person = { ini: string; name: string; where: string; status: string; free: boolean; kind: 'doctor' | 'nurse' | 'pharmacy' }
export const DIRECTORY: Person[] = [
  { ini: 'CN', name: 'Dr Chidi Nwachukwu', where: 'General · Room 3A', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'AL', name: 'Dr Amina Lawal', where: 'Doctor on call today', status: 'Free now', free: true, kind: 'doctor' },
  { ini: 'TB', name: 'Dr Tunde Bello', where: 'Heart rehab · 2nd floor', status: 'Off until 14:00', free: false, kind: 'doctor' },
  { ini: 'FA', name: 'Nurse Funke Ade', where: 'Heart clinic · Ward 2', status: 'Free now', free: true, kind: 'nurse' },
  { ini: 'KB', name: 'Nurse Kemi Balogun', where: 'Ward 2 · nights', status: 'Off until 19:00', free: false, kind: 'nurse' },
  { ini: 'SG', name: 'Sani Garba', where: 'Pharmacist · ground floor', status: 'Free now', free: true, kind: 'pharmacy' },
  { ini: 'CS', name: 'Central store', where: 'Supplies', status: 'Open until 16:00', free: true, kind: 'pharmacy' },
]

export type Thread = { id: string; ini: string; name: string; role: string; at: string; preview: string; unread?: boolean; kind: 'doctor' | 'nurse' | 'pharmacy' | 'patient' }
export const TEAM_THREADS: Thread[] = [
  { id: 'sani', kind: 'pharmacy', ini: 'SG', name: 'Sani Garba', role: 'Pharmacist', at: '11:26', preview: 'RX-3390 is on hold for Bola', unread: true },
  { id: 'funke', kind: 'nurse', ini: 'FA', name: 'Nurse Funke Ade', role: 'Nurse · Heart clinic', at: '10:47', preview: 'Kelechi is here, chest tightness', unread: true },
  { id: 'bello', kind: 'doctor', ini: 'TB', name: 'Dr Tunde Bello', role: 'Heart rehab', at: 'Mon', preview: 'Accepted Emeka for rehab' },
  { id: 'lab', kind: 'doctor', ini: 'LB', name: 'Lab', role: 'Central lab', at: 'Mon', preview: "Halima's sample needs a repeat" },
]
export const PATIENT_THREADS: Thread[] = [
  { id: 'p-chiamaka', kind: 'patient', ini: 'CE', name: 'Chiamaka Eze', role: 'Patient · reads Igbo', at: '09:12', preview: 'Can I take the pill at night instead?' },
  { id: 'p-aisha', kind: 'patient', ini: 'AB', name: 'Aisha Bello', role: 'Patient · reads Hausa', at: 'Yesterday', preview: 'I typed my home blood pressure' },
]

// Demo stand-ins for the real emergency line and pre-arrival link.
export const ER_LINE = '0809 000 0112'
export const ER_LINK = 'obioma.ilera.ng/er'
// Each partner unit's link carries its own code.
export const PARTNER_CODES: Record<string, string> = { 'RS-14': 'FRSC Enugu · unit RS-14', 'SA-02': 'State ambulance · crew 2', 'PC-C1': 'Police, Central division', 'FS-E1': 'Fire service, Enugu' }

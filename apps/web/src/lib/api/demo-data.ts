import type { Appointment, Department, Doctor, Me } from './types'

// Seeded data for demo mode. Made-up people and a made-up hospital.
export const DEMO_ACCOUNT = { email: 'chiamaka@demo.ilera.ng', password: 'demo-1234' }

export const DEMO_ME: Me = { id: 'p-chiamaka', firstName: 'Chiamaka', lastName: 'Eze', role: 'ROLE_PATIENT' }

const dept = (id: string, name: string, code: string, location: string, head: string, description: string): Department => ({
  id, name, code, location, departmentHead: head, phoneNumber: '08000002233', email: `${code.toLowerCase()}@obioma.demo`, description,
})

export const DEPARTMENTS: Department[] = [
  dept('d-gen', 'General doctor', 'GEN', 'Ground floor', 'Dr Emeka Nwosu', 'Fever, pain, a check-up, or when you are not sure.'),
  dept('d-heart', 'Heart', 'CARD', 'Room 3B', 'Dr Adaeze Okafor', 'Chest pain, high blood pressure, heart checks.'),
  dept('d-child', 'Children', 'PAED', 'Room 1A', 'Dr Funmi Bello', 'Babies and children up to 16.'),
  dept('d-women', "Women's health", 'OBGY', 'Room 2C', 'Dr Ngozi Obi', 'Pregnancy, periods and family planning.'),
  dept('d-eyes', 'Eyes', 'OPHT', 'Room 4A', 'Dr Ibrahim Musa', 'Eye tests, glasses and eye pain.'),
  dept('d-teeth', 'Teeth', 'DENT', 'Room 4D', 'Dr Halima Yusuf', 'Toothache, cleaning and fillings.'),
]

const doc = (id: string, firstName: string, lastName: string, department: string, specialization: string, startTime: string, endTime: string): Doctor => ({
  id, firstName, lastName, department, specialization, startTime, endTime, isAvailable: true,
})

export const DOCTORS: Doctor[] = [
  doc('dr-nwosu', 'Emeka', 'Nwosu', 'General doctor', 'Family medicine', '08:00:00', '13:00:00'),
  doc('dr-adeyemi', 'Bola', 'Adeyemi', 'General doctor', 'Family medicine', '12:00:00', '16:00:00'),
  doc('dr-okafor', 'Adaeze', 'Okafor', 'Heart', 'Cardiology', '09:00:00', '15:30:00'),
  doc('dr-ude', 'Nnamdi', 'Ude', 'Heart', 'Cardiology', '10:00:00', '14:00:00'),
  doc('dr-bello', 'Funmi', 'Bello', 'Children', 'Paediatrics', '08:30:00', '14:00:00'),
  doc('dr-obi', 'Ngozi', 'Obi', "Women's health", 'Obstetrics', '09:00:00', '13:00:00'),
  doc('dr-musa', 'Ibrahim', 'Musa', 'Eyes', 'Ophthalmology', '09:00:00', '12:00:00'),
  doc('dr-yusuf', 'Halima', 'Yusuf', 'Teeth', 'Dentistry', '10:00:00', '15:00:00'),
]

/** Other patients' visits, so some slots show as taken. Dates are filled in relative to today. */
export const TAKEN: Array<{ doctorId: string; dayOffset: number; time: string }> = [
  { doctorId: 'dr-okafor', dayOffset: 0, time: '10:00:00' },
  { doctorId: 'dr-okafor', dayOffset: 0, time: '14:30:00' },
  { doctorId: 'dr-okafor', dayOffset: 1, time: '09:00:00' },
  { doctorId: 'dr-nwosu', dayOffset: 0, time: '08:30:00' },
  { doctorId: 'dr-bello', dayOffset: 0, time: '09:00:00' },
]

export type StoredAppointment = Appointment

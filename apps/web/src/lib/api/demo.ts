import { nextWeekdays } from '@/lib/time'
import { DEMO_ACCOUNT, DEMO_ME, DEPARTMENTS, DOCTORS, TAKEN } from './demo-data'
import { ApiError, type Api, type Appointment } from './types'

// In-browser stand-in for the API. Bookings are kept in localStorage.
const KEY = 'ilera.demo.appointments'
const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms))

const doctorName = (id: string) => {
  const d = DOCTORS.find((x) => x.id === id)
  return d ? `Dr ${d.firstName} ${d.lastName}` : 'Doctor'
}

const seeded = (): Appointment[] => {
  const days = nextWeekdays(5)
  return TAKEN.map((t, i) => ({
    id: `seed-${i}`, patientId: 'p-other', doctorId: t.doctorId, doctorName: doctorName(t.doctorId),
    appointmentDate: days[t.dayOffset], appointmentTime: t.time, reason: 'Check-up', status: 'CONFIRMED',
  }))
}

const mine = (): Appointment[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Appointment[] } catch { return [] }
}
const save = (list: Appointment[]) => localStorage.setItem(KEY, JSON.stringify(list))
const everything = () => [...seeded(), ...mine()]

export const demo: Api = {
  login: async (email, password) => {
    await wait(500)
    if (email.trim().toLowerCase() !== DEMO_ACCOUNT.email || password !== DEMO_ACCOUNT.password) {
      throw new ApiError('That email and password do not match.', 401)
    }
    return { token: 'demo-token', role: 'ROLE_PATIENT' }
  },
  me: async () => { await wait(150); return DEMO_ME },
  departments: async () => { await wait(); return DEPARTMENTS },
  doctors: async () => { await wait(); return DOCTORS },
  bookedSlots: async (id, from, to) => {
    await wait()
    return everything()
      .filter((a) => a.doctorId === id && a.status !== 'CANCELLED' && a.appointmentDate >= from && a.appointmentDate <= to)
      .map((a) => ({ date: a.appointmentDate, time: a.appointmentTime }))
  },
  patientAppointments: async (id) => { await wait(); return everything().filter((a) => a.patientId === id) },
  visitNotes: async () => { await wait(); return [] },
  appointment: async (id) => {
    await wait(200)
    const a = everything().find((x) => x.id === id)
    if (!a) throw new ApiError('We could not find that visit.', 404)
    return a
  },
  cancel: async (id) => {
    await wait(500)
    const list = mine()
    const a = list.find((x) => x.id === id)
    if (!a) throw new ApiError('We could not find that visit.', 404)
    a.status = 'CANCELLED'
    save(list)
    return a
  },
  book: async (input) => {
    await wait(700)
    const clash = everything().some((a) => a.doctorId === input.doctorId && a.appointmentDate === input.appointmentDate
      && a.appointmentTime.slice(0, 5) === input.appointmentTime.slice(0, 5) && a.status !== 'CANCELLED')
    if (clash) throw new ApiError('Someone just took that time. Please pick another.', 409)
    const d = DOCTORS.find((x) => x.id === input.doctorId)
    const created: Appointment = {
      ...input, id: `VIS-${Math.floor(10000 + Math.random() * 89999)}`, doctorName: doctorName(input.doctorId),
      patientName: `${DEMO_ME.firstName} ${DEMO_ME.lastName}`, doctorSpecialization: d?.specialization, doctorDepartment: d?.department,
      status: 'PENDING', createdAt: new Date().toISOString(),
    }
    save([...mine(), created])
    return created
  },
}

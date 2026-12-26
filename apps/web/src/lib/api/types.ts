// Shapes returned by the Spring Boot API (see the backend's DTOs and entities).
export type Role = 'ROLE_PATIENT' | 'ROLE_DOCTOR' | 'ROLE_ADMIN'

export type LoginResponse = { token: string; role: Role }

export type Me = { id: string; firstName: string; lastName: string; role: Role }

export type Department = {
  id: string
  name: string
  code: string
  location: string
  departmentHead: string
  phoneNumber: string
  email: string
  description: string
}

export type Doctor = {
  id: string
  firstName: string
  lastName: string
  specialization: string
  department: string
  startTime: string
  endTime: string
  isAvailable: boolean | null
  profilePictureUrl?: string | null
}

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'MISSED'

export type Appointment = {
  id: string
  patientId: string
  doctorId: string
  doctorName?: string
  patientName?: string
  doctorSpecialization?: string
  appointmentDate: string
  appointmentTime: string
  reason: string
  meetingLink?: string | null
  status: AppointmentStatus
  createdAt?: string
}

export type NewAppointment = Pick<Appointment, 'patientId' | 'doctorId' | 'appointmentDate' | 'appointmentTime' | 'reason'>

/** A time a doctor is already booked. No patient details. */
export type BookedSlot = { date: string; time: string }

export type Page<T> = { content: T[]; totalElements: number }

/** Everything the screens need from a backend. Demo and live both implement it. */
export type Api = {
  login: (email: string, password: string) => Promise<LoginResponse>
  me: (token: string) => Promise<Me>
  departments: () => Promise<Department[]>
  doctors: () => Promise<Doctor[]>
  bookedSlots: (doctorId: string, from: string, to: string) => Promise<BookedSlot[]>
  patientAppointments: (patientId: string) => Promise<Appointment[]>
  appointment: (id: string) => Promise<Appointment>
  book: (input: NewAppointment) => Promise<Appointment>
  cancel: (id: string) => Promise<Appointment>
}

/** An error the screens can show as is. */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

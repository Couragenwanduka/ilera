import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type NewAppointment } from '@/lib/api'

export const useDepartments = () => useQuery({ queryKey: ['departments'], queryFn: api.departments, staleTime: 5 * 60_000 })

export const useDoctors = () => useQuery({ queryKey: ['doctors'], queryFn: api.doctors, staleTime: 5 * 60_000 })

/** Taken times for one doctor across the days on screen. */
export const useBookedSlots = (doctorId: string | undefined, from: string, to: string) =>
  useQuery({ queryKey: ['appointments', 'booked', doctorId, from, to], queryFn: () => api.bookedSlots(doctorId!, from, to), enabled: !!doctorId })

export const usePatientAppointments = (patientId: string | undefined) =>
  useQuery({ queryKey: ['appointments', 'patient', patientId], queryFn: () => api.patientAppointments(patientId!), enabled: !!patientId })

/** What the doctor wrote for the patient on finished visits. */
export const useVisitNotes = (patientId: string | undefined, enabled = true) =>
  useQuery({ queryKey: ['visit-notes', patientId], queryFn: () => api.visitNotes(patientId!), enabled: !!patientId && enabled })

export const useAppointment = (id: string | undefined) =>
  useQuery({ queryKey: ['appointment', id], queryFn: () => api.appointment(id!), enabled: !!id })

export const useCancel = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.cancel(id),
    onSuccess: (a) => {
      qc.setQueryData(['appointment', a.id], a)
      qc.invalidateQueries({ queryKey: ['appointments'] })
    },
  })
}

export const useBook = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewAppointment) => api.book(input),
    onSuccess: (a) => {
      qc.setQueryData(['appointment', a.id], a)
      qc.invalidateQueries({ queryKey: ['appointments'] })
    },
  })
}

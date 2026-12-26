import { post, request } from '@/lib/api'
import type { AmbulanceBoard, AmbulanceJob, CrewView, Handover, JobPriority, NewCall, NewVitals, Van, VanState } from './types'

export const ambulanceApi = {
  ambulanceBoard: () => request<AmbulanceBoard>('/ambulance/board'),
  ambulanceJob: (id: string) => request<AmbulanceJob>(`/ambulance/jobs/${id}`),
  newCall: (c: NewCall) => post<AmbulanceJob>('/ambulance/jobs', c),
  triageJob: (id: string, priority: JobPriority) => post<AmbulanceJob>(`/ambulance/jobs/${id}/triage`, { priority }),
  dispatchJob: (id: string, ambulanceId: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/dispatch`, { ambulanceId }),
  jobDestination: (id: string, destination: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/destination`, { destination }),
  jobNote: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/notes`, { text }),
  cancelJob: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/cancel`, { text }),
  passOnJob: (id: string, text: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/pass-on`, { text }),
  acceptHandover: (id: string) => post<AmbulanceJob>(`/ambulance/jobs/${id}/accept`),
  setVanState: (id: string, state: VanState, note?: string) => post<Van>(`/ambulance/vans/${id}/state`, { state, note }),
  crewMe: () => request<CrewView>('/crew/me'),
  crewOnScene: () => post<AmbulanceJob>('/crew/job/on-scene'),
  crewLeaving: () => post<AmbulanceJob>('/crew/job/leaving'),
  crewAction: (text: string) => post<AmbulanceJob>('/crew/job/actions', { text }),
  crewVitals: (v: NewVitals) => post<AmbulanceJob>('/crew/job/vitals', v),
  crewHandover: (h: Handover) => post<AmbulanceJob>('/crew/job/handover', h),
  crewVanReady: () => post<Van>('/crew/van/ready'),
}

import { request } from '@/lib/api'
import type { ConsentForm, Medicines, MyResult } from './types'

const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })

export const healthApi = {
  results: (patientId: string) => request<MyResult[]>(`/patients/${patientId}/results`),
  medicines: () => request<Medicines>('/me/medicines'),
  setTimes: (itemId: string, times: string[]) => send<Medicines>('PUT', `/me/medicines/${itemId}/times`, { times }),
  markDose: (itemId: string, time: string, taken: boolean) => send<Medicines>('POST', `/me/medicines/${itemId}/doses`, { time, taken }),
  consents: () => request<ConsentForm[]>('/me/consents'),
  consent: (surgeryId: string) => request<ConsentForm>(`/me/consents/${surgeryId}`),
  sign: (surgeryId: string) => send<ConsentForm>('POST', `/me/consents/${surgeryId}/sign`, { understood: true, nurseHere: true }),
  ask: (surgeryId: string, text: string) => send<ConsentForm>('POST', `/me/consents/${surgeryId}/questions`, { text }),
}

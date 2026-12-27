import { post, request } from '@/lib/api'
import type { NewReading } from '@/modules/visits'
import type {
  AlertSettings, Colour, DoctorLine, ErBoard, ErCase, LinkCheck, NewAlertSettings, NewCase, NewNotice, Outcome, PageView, Partner, PartnerOverview,
} from './types'

export const erApi = {
  board: () => request<ErBoard>('/er/board'),
  start: (c: NewCase) => post<ErCase>('/er/cases', c),
  get: (id: string) => request<ErCase>(`/er/cases/${id}`),
  colour: ({ id, colour }: { id: string; colour: Colour }) => post<ErCase>(`/er/cases/${id}/colour`, { colour }),
  bay: ({ id, bay }: { id: string; bay: string }) => post<ErCase>(`/er/cases/${id}/bay`, { bay }),
  note: ({ id, text }: { id: string; text: string }) => post<ErCase>(`/er/cases/${id}/notes`, { text }),
  vitals: ({ id, reading }: { id: string; reading: NewReading }) => post<ErCase>(`/er/cases/${id}/vitals`, reading),
  seen: (id: string) => post<ErCase>(`/er/cases/${id}/seen`),
  link: ({ id, patientId }: { id: string; patientId: string }) => post<void>(`/er/cases/${id}/link`, { patientId }),
  close: ({ id, outcome, note }: { id: string; outcome: Outcome; note: string }) => post<ErCase>(`/er/cases/${id}/close`, { outcome, note: note || null }),
  noticeSeen: (id: string) => post<unknown>(`/er/notices/${id}/seen`),
  page: (p: { caseId: string; doctorId: string; place: string; summary: string }) => post<PageView>('/pages', p),
  myPages: () => request<PageView[]>('/pages/mine'),
  reply: ({ id, answer, passTo }: { id: string; answer: 'COMING' | 'CANT'; passTo?: string }) => post<PageView>(`/pages/${id}/reply`, { answer, passTo: passTo ?? null }),
  partnerLink: (code: string) => request<LinkCheck>(`/partner-link/${encodeURIComponent(code)}`),
  partnerNotice: ({ code, ...n }: NewNotice & { code: string }) => post<void>(`/partner-link/${encodeURIComponent(code)}/notices`, n),
  settings: () => request<AlertSettings>('/admin/emergency-settings'),
  saveSettings: (s: NewAlertSettings) => request<AlertSettings>('/admin/emergency-settings', { method: 'PUT', body: JSON.stringify(s) }),
  partners: () => request<PartnerOverview>('/admin/partners'),
  addPartner: (p: { name: string; kind: string }) => post<Partner>('/admin/partners', p),
  newCode: (id: string) => post<Partner>(`/admin/partners/${id}/new-code`),
  partnerOn: ({ id, on }: { id: string; on: boolean }) => post<Partner>(`/admin/partners/${id}/${on ? 'on' : 'off'}`),
  doctors: async () => (await request<{ content: DoctorLine[] }>('/doctor?size=200')).content,
}

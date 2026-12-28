import { post, request } from '@/lib/api'
import type { Certificate, NewCertificate, BillTalk, Colleague, DeathLine, DeathView, IdKind, NewDeath, Prepare } from './types'

export const deathApi = {
  prepare: ({ patientId, erCaseId }: { patientId?: string; erCaseId?: string }) =>
    request<Prepare>(`/deaths/prepare?${patientId ? `patientId=${patientId}` : `erCaseId=${erCaseId}`}`),
  sign: (d: NewDeath) => post<DeathView>('/deaths', d),
  list: () => request<DeathLine[]>('/deaths'),
  get: (id: string) => request<DeathView>(`/deaths/${id}`),
  /** Undefined (204) until a doctor writes it. */
  certificate: (id: string) => request<Certificate | undefined>(`/deaths/${id}/certificate`).then((c) => c ?? null),
  certify: ({ id, ...c }: NewCertificate & { id: string }) => post<Certificate>(`/deaths/${id}/certificate`, c),
  colleagues: () => request<Colleague[]>('/colleagues'),
  mortuary: (id: string) => post<DeathView>(`/deaths/${id}/mortuary`),
  policeCleared: ({ id, reference }: { id: string; reference: string }) => post<DeathView>(`/deaths/${id}/police-cleared`, { reference }),
  belongings: ({ id, items, secondBy }: { id: string; items: string[]; secondBy: string }) => post<DeathView>(`/deaths/${id}/belongings`, { items, secondBy }),
  idCheck: ({ id, ...b }: { id: string; kinName: string; relation: string; idKind: IdKind }) => post<DeathView>(`/deaths/${id}/id-check`, b),
  form: (id: string) => post<DeathView>(`/deaths/${id}/form`),
  billTalk: ({ id, when }: { id: string; when: BillTalk }) => post<DeathView>(`/deaths/${id}/bill-talk`, { when }),
  familyCall: ({ id, note }: { id: string; note: string }) => post<DeathView>(`/deaths/${id}/family-call`, { note }),
  release: ({ id, releasedTo }: { id: string; releasedTo: string }) => post<DeathView>(`/deaths/${id}/release`, { releasedTo }),
}

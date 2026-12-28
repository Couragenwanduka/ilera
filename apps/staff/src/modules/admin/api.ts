import { post, request } from '@/lib/api'
import type {
  Accounts, ActivityDay, Closure, NewClosure, OnCallRota, DeskLink, FamilyLink, ActivityKind, Department, Directory, NewDepartment, NewDoctor, NewPerson, Overview, Person, Rule, SetupCode, StaffRole, VisitRow,
} from './types'

export const adminApi = {
  theatres: async () => (await request<{ theatres: Array<{ id: string; name: string }> }>('/theatres/day')).theatres,
  closures: () => request<Closure[]>('/theatres/closures'),
  closeTheatre: (c: NewClosure) => post<Closure[]>('/theatres/closures', c),
  reopenTheatre: (id: string) => post<Closure[]>(`/theatres/closures/${id}/reopen`),
  onCall: () => request<OnCallRota>('/on-call'),
  setOnCall: ({ date, doctorIds }: { date: string; doctorIds: string[] }) => request<OnCallRota>('/on-call', { method: 'PUT', body: JSON.stringify({ date, doctorIds }) }),
  overview: () => request<Overview>('/admin/overview'),
  visits: (day: string) => request<VisitRow[]>(`/admin/visits?day=${day}`),
  move: ({ id, ...m }: { id: string; doctorId: string; date: string; time: string }) => post<VisitRow>(`/admin/appointments/${id}/move`, m),
  accounts: (q: string) => request<Accounts>(`/admin/accounts${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  roles: () => request<Rule[]>('/admin/roles'),
  activity: (day: string, kind: ActivityKind | '') => request<ActivityDay>(`/admin/activity?day=${day}${kind ? `&kind=${kind}` : ''}`),
  people: () => request<Directory>('/admin/people'),
  addPerson: (p: NewPerson) => post<{ person: Person; setup: SetupCode }>('/admin/people', p),
  setupCode: ({ role, id }: { role: StaffRole; id: string }) => post<SetupCode>(`/admin/people/${role}/${id}/setup-code`),
  setActive: ({ id, on }: { id: string; on: boolean }) => post<Person>(`/admin/people/staff/${id}/${on ? 'on' : 'off'}`),
  deskLink: (l: DeskLink) => post<FamilyLink>('/admin/family-links', l),
  departments: () => request<Department[]>('/department'),
  addDepartment: (d: NewDepartment) => post<Department>('/department', d),
  addDoctor: (d: NewDoctor) => post<{ id: string }>('/doctor', d),
  doctors: async () => (await request<{ content: Array<{ id: string; firstName: string; lastName: string; department: string }> }>('/doctor?size=200')).content,
}

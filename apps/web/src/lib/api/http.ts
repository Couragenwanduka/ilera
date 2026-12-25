import { token } from './session'
import { ApiError, type Api, type Appointment, type BookedSlot, type Department, type Doctor, type LoginResponse, type Me, type Page } from './types'

// Talks to the Spring Boot API through the dev proxy at /api.
export const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  const t = token()
  if (t) headers.set('Authorization', `Bearer ${t}`)

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new ApiError('We could not reach the hospital system. Check your connection and try again.', 0)
  }
  if (res.status === 401) throw new ApiError('That email and password do not match.', 401)
  if (res.status === 403) throw new ApiError('Your account cannot see this yet.', 403)
  if (!res.ok) {
    // The API sends {"error": "..."} for rule breaks (clash, outside hours) and plain text elsewhere.
    const text = await res.text().catch(() => '')
    let message = text
    try { message = (JSON.parse(text) as { error?: string }).error ?? '' } catch { /* plain text */ }
    throw new ApiError(message && message.length < 200 ? message : 'The hospital system had a problem.', res.status)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

// Pageable endpoints: ask for one big page; enough for a single hospital's lists.
const all = async <T>(path: string) => (await request<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}size=200`)).content

export const http: Api = {
  login: (email, password) => request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  // Login returns only a token and a role, so the id and name come from /me.
  me: (t) => request<Me>('/auth/me', { headers: { Authorization: `Bearer ${t}` } }),
  departments: () => request<Department[]>('/department'),
  doctors: () => all<Doctor>('/doctor'),
  bookedSlots: (id, from, to) => request<BookedSlot[]>(`/appointments/doctor/${id}/booked?from=${from}&to=${to}`),
  patientAppointments: (id) => all<Appointment>(`/appointments/patient/${id}`),
  appointment: (id) => request<Appointment>(`/appointments/${id}`),
  cancel: (id) => request<Appointment>(`/appointments/${id}/cancel`, { method: 'PATCH' }),
  book: (input) => request<Appointment>('/appointments', { method: 'POST', body: JSON.stringify(input) }),
}

import { staffSession } from '@/lib/session'

// Talks to the Spring Boot API through the dev proxy (or nginx in Docker) at /api.
export const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  // JSON bodies are strings; a FormData upload sets its own type and boundary.
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  const token = staffSession.get()?.token
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new ApiError('We could not reach the hospital system. Check the network and try again.', 0)
  }
  if (!res.ok) {
    // The API sends {"error": "..."} with a plain reason.
    const text = await res.text().catch(() => '')
    let message = ''
    try { message = (JSON.parse(text) as { error?: string }).error ?? '' } catch { /* not JSON */ }
    if (!message) {
      message = res.status === 401 ? 'Your sign-in has ended. Sign in again.'
        : res.status === 403 ? 'Your role cannot do this.'
          : 'The hospital system had a problem.'
    }
    if (res.status === 401 && path !== '/auth/staff-login') staffSession.signOut()
    throw new ApiError(message.length < 200 ? message : 'The hospital system had a problem.', res.status)
  }
  // 204 and other empty answers come back as undefined.
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** A file the API sends back (a photo or PDF), as a Blob. Sent with the sign-in like every request. */
export const requestBlob = async (path: string): Promise<Blob> => {
  const token = staffSession.get()?.token
  const res = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => null)
  if (!res) throw new ApiError('We could not reach the hospital system. Check the network and try again.', 0)
  if (!res.ok) throw new ApiError(res.status === 404 ? 'We could not find that file.' : 'The hospital system had a problem.', res.status)
  return res.blob()
}

export const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

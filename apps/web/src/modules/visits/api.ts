import { request } from '@/lib/api'
import type { DayReply, MyDayVisit } from './types'

export const visitsApi = {
  today: () => request<MyDayVisit[]>('/me/on-the-way'),
  reply: ({ id, status, minutesAway }: { id: string; status: DayReply; minutesAway?: number }) =>
    request<MyDayVisit>(`/me/on-the-way/${id}`, { method: 'POST', body: JSON.stringify({ status, minutesAway }) }),
}

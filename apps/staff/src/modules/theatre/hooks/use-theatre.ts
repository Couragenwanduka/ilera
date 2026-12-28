import { useQuery } from '@tanstack/react-query'
import type { CheckKey, NewSurgery, Urgency } from '../types'
import { useInvalidating } from '@/lib/api'
import { theatreApi } from '../api'

const THEATRE = ['theatre'] as const

export const useTheatreDay = () => useQuery({ queryKey: [...THEATRE, 'day'], queryFn: theatreApi.theatreDay })

export const useTheatreSlots = (minutes: number, urgency: Urgency) =>
  useQuery({ queryKey: [...THEATRE, 'slots', minutes, urgency], queryFn: () => theatreApi.theatreSlots(minutes, urgency) })

export const useBookSurgery = () => useInvalidating(THEATRE, (s: NewSurgery) => theatreApi.bookSurgery(s))

export const useTickCheck = () => useInvalidating(THEATRE, ({ id, key, done }: { id: string; key: CheckKey; done: boolean }) => theatreApi.tickCheck(id, key, done))

export const useStartSurgery = () => useInvalidating(THEATRE, theatreApi.startSurgery)

export const useFinishSurgery = () => useInvalidating(THEATRE, theatreApi.finishSurgery)

export const useCancelSurgery = () => useInvalidating(THEATRE, theatreApi.cancelSurgery)

export const useConsentForm = (id: string | null) =>
  useQuery({ queryKey: [...THEATRE, 'consent', id], queryFn: () => theatreApi.consentForm(id!), enabled: !!id, refetchInterval: 15_000 })
export const useExplain = () => useInvalidating(THEATRE, theatreApi.explain)
export const useNurseWith = () => useInvalidating(THEATRE, theatreApi.nurseWith)
export const useAnswerQuestion = () => useInvalidating(THEATRE, theatreApi.answer)

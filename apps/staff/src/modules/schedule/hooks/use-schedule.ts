import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import { scheduleApi } from '../api'

export const useWeek = (day: string) => useQuery({ queryKey: ['schedule', day], queryFn: () => scheduleApi.week(day), placeholderData: keepPreviousData })
export const useAddTimeOff = () => useInvalidating(['schedule'], scheduleApi.addTimeOff)
export const useRemoveTimeOff = () => useInvalidating(['schedule'], scheduleApi.removeTimeOff)

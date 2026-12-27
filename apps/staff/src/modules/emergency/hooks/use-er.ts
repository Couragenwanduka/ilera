import { useMutation, useQuery } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import { erApi } from '../api'

const ER = ['er'] as const
// The board and pages refresh fast: someone may be on the way in.
export const useErBoard = () => useQuery({ queryKey: [...ER, 'board'], queryFn: erApi.board, refetchInterval: 10_000 })
export const useErCase = (id: string | null) => useQuery({ queryKey: [...ER, 'case', id], queryFn: () => erApi.get(id!), enabled: !!id, refetchInterval: 10_000 })
export const useMyPages = () => useQuery({ queryKey: [...ER, 'pages'], queryFn: erApi.myPages, refetchInterval: 5_000 })
export const useDoctors = () => useQuery({ queryKey: ['doctors'], queryFn: erApi.doctors, staleTime: 5 * 60_000 })

export const useStartCase = () => useInvalidating(ER, erApi.start)
export const useCaseColour = () => useInvalidating(ER, erApi.colour)
export const useCaseBay = () => useInvalidating(ER, erApi.bay)
export const useCaseNote = () => useInvalidating(ER, erApi.note)
export const useCaseVitals = () => useInvalidating(ER, erApi.vitals)
export const useCaseSeen = () => useInvalidating(ER, erApi.seen)
export const useLinkCase = () => useInvalidating(ER, erApi.link)
export const useCloseCase = () => useInvalidating(ER, erApi.close)
export const useNoticeSeen = () => useInvalidating(ER, erApi.noticeSeen)
export const usePage = () => useInvalidating(ER, erApi.page)
export const useReplyPage = () => useInvalidating(ER, erApi.reply)

export const usePartnerLink = (code: string) =>
  useQuery({ queryKey: ['partner-link', code], queryFn: () => erApi.partnerLink(code), enabled: !!code, retry: false, refetchInterval: false })
export const usePartnerNotice = () => useMutation({ mutationFn: erApi.partnerNotice })

export const useAlertSettings = () => useQuery({ queryKey: ['er-settings'], queryFn: erApi.settings, refetchInterval: false })
export const useSaveAlertSettings = () => useInvalidating(['er-settings'], erApi.saveSettings)
export const usePartners = () => useQuery({ queryKey: ['partners'], queryFn: erApi.partners })
export const useAddPartner = () => useInvalidating(['partners'], erApi.addPartner)
export const useNewPartnerCode = () => useInvalidating(['partners'], erApi.newCode)
export const usePartnerOn = () => useInvalidating(['partners'], erApi.partnerOn)

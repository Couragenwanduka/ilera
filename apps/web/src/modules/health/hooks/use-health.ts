import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { healthApi } from '../api'
import type { ConsentForm, Medicines } from '../types'

export const useMedicines = () => useQuery({ queryKey: ['me', 'medicines'], queryFn: healthApi.medicines })

const useSetMedicines = () => {
  const qc = useQueryClient()
  return (m: Medicines) => {
    qc.setQueryData(['me', 'medicines'], m)
    void qc.invalidateQueries({ queryKey: ['me', 'home'] })
  }
}

export const useSetTimes = () => {
  const set = useSetMedicines()
  return useMutation({ mutationFn: ({ itemId, times }: { itemId: string; times: string[] }) => healthApi.setTimes(itemId, times), onSuccess: set })
}

export const useMarkDose = () => {
  const set = useSetMedicines()
  return useMutation({ mutationFn: ({ itemId, time, taken }: { itemId: string; time: string; taken: boolean }) => healthApi.markDose(itemId, time, taken), onSuccess: set })
}

export const useConsents = () => useQuery({ queryKey: ['me', 'consents'], queryFn: healthApi.consents })

export const useConsent = (surgeryId: string | undefined) =>
  useQuery({ queryKey: ['me', 'consent', surgeryId], queryFn: () => healthApi.consent(surgeryId!), enabled: !!surgeryId, refetchInterval: (q) => (q.state.data?.nurseHereNow || q.state.data?.signedAt ? false : 10000) })

const useSetConsent = () => {
  const qc = useQueryClient()
  return (c: ConsentForm) => {
    qc.setQueryData(['me', 'consent', c.surgeryId], c)
    void qc.invalidateQueries({ queryKey: ['me', 'consents'] })
  }
}

export const useSignConsent = () => useMutation({ mutationFn: healthApi.sign, onSuccess: useSetConsent() })

export const useAskSurgeon = () =>
  useMutation({ mutationFn: ({ surgeryId, text }: { surgeryId: string; text: string }) => healthApi.ask(surgeryId, text), onSuccess: useSetConsent() })

export const useMyResults = (patientId: string) => useQuery({ queryKey: ['me', 'results', patientId], queryFn: () => healthApi.results(patientId) })

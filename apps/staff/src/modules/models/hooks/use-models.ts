import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { modelsApi } from '../api'

const MODELS = ['models'] as const

export const useModels = () => useQuery({ queryKey: MODELS, queryFn: modelsApi.models })

const useModelsMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: MODELS }) })
}

export const useRunModels = () => useModelsMutation(modelsApi.runModels)

export const useRebuildResearch = () => useModelsMutation(modelsApi.rebuildResearch)

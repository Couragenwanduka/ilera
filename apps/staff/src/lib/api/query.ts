import { useMutation, useQueryClient } from '@tanstack/react-query'

export const useInvalidating = <A, R>(key: readonly string[], fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: key }) })
}

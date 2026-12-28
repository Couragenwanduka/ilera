import { useMutation } from '@tanstack/react-query'
import { dictationApi } from '../api'

export const useTranscribe = () => useMutation({ mutationFn: dictationApi.transcribe })

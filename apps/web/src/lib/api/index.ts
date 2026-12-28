import { API_MODE } from '@/lib/config'
import { demo } from './demo'
import { http } from './http'

export const api = API_MODE === 'live' ? http : demo
export * from './types'
export { request, requestBlob } from './http'

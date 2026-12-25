// The only place that reads environment variables.
export type ApiMode = 'demo' | 'live'

export const API_MODE: ApiMode = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'demo'
export const isLive = API_MODE === 'live'

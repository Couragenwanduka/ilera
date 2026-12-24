// The only place that reads environment variables.
export type ApiMode = 'demo' | 'live'

const mode = import.meta.env.VITE_API_MODE
export const API_MODE: ApiMode = mode === 'live' ? 'live' : 'demo'

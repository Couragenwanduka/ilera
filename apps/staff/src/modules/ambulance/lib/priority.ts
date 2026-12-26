import type { JobPriority } from '../types'

export const PRIORITY_TONE: Record<JobPriority, 'alarm' | 'kola' | 'safe'> = { RED: 'alarm', AMBER: 'kola', GREEN: 'safe' }
export const PRIORITY_TEXT: Record<JobPriority, string> = { RED: 'Red · life at risk', AMBER: 'Amber · urgent', GREEN: 'Green · can wait' }

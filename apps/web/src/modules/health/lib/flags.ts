import type { Flag } from '../types'

// The lab's own flag, in plain words. Ìlera adds no ranges of its own.
export const FLAG: Record<Flag, [string, string]> = {
  NORMAL: ['In the usual range', 'text-ink'],
  HIGH: ['Higher than usual', 'text-amber-ink'],
  LOW: ['Lower than usual', 'text-amber-ink'],
  ABNORMAL: ['Not the usual result', 'text-amber-ink'],
  CRITICAL: ['Needs attention now', 'text-alarm'],
}

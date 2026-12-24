import type { Result } from '../../lib/demo/world'

export const VERDICT: Record<Result['verdict'], string> = {
  fine: 'bg-safe text-safe-ink',
  watch: 'bg-amber text-amber-ink',
  act: 'bg-alarm-soft text-alarm',
}

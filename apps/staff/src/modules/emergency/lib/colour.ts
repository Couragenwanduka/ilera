import type { Colour, Outcome } from '../types'

export const COLOUR: Record<Colour, { tag: string; card: string; tagCls: string; target: number }> = {
  RED: { tag: 'RED · NOW', card: 'bg-alarm text-white', tagCls: 'bg-white/20', target: 0 },
  AMBER: { tag: 'AMBER · 30 MIN', card: 'bg-[#FFF1D6] text-[#5C3600]', tagCls: 'bg-[#8A5200] text-white', target: 30 },
  GREEN: { tag: 'GREEN · 2 H', card: 'bg-safe text-[#1E4D33]', tagCls: 'bg-[#1E6B42] text-white', target: 120 },
}

export const OUTCOMES: Array<[Outcome, string]> = [
  ['THEATRE', 'To theatre'], ['ADMITTED', 'Admitted to a ward'], ['HOME', 'Sent home'], ['REFERRED', 'Referred on'], ['LEFT', 'Left before being seen'], ['DIED', 'Died'],
]

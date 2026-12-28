import type { Flag, LabValue } from '../types'

/** One line of the result form as the scientist types it. fixed: the label comes from the test or the sent result, and is not retyped. */
export type Line = { label: string; value: string; unit: string; range: string; flag: Flag | ''; fixed: boolean }

/** The lines of a sent result, to start a correction from. */
export const linesFrom = (values: LabValue[]): Line[] =>
  values.map((v) => ({ label: v.label, value: v.value, unit: v.unit ?? '', range: v.range ?? '', flag: v.flag, fixed: true }))

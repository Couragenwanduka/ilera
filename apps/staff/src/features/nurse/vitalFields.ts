// The vitals form fields and the quick checks shown when the nurse leaves a field.
// The demo and live screens share them. These are hints for the nurse, not a score.
export type VitalField = { key: VitalKey; label: string; unit: string; value: string; check: (v: string) => [string, boolean] | null }
export type VitalKey = 'bp' | 'pulse' | 'temp' | 'ox' | 'breath' | 'weight'

export const num = (v: string) => Number(v.replace(',', '.'))

export const FIELDS: VitalField[] = [
  { key: 'bp', label: 'Blood pressure', unit: 'mmHg', value: '122/78', check: (v) => { const [a] = v.split('/').map(Number); return a ? (a >= 140 ? ['↑ High', false] : a < 90 ? ['↓ Low', false] : ['✓ Normal', true]) : null } },
  { key: 'pulse', label: 'Pulse', unit: 'per min', value: '84', check: (v) => (v ? (num(v) > 100 ? ['↑ Fast', false] : num(v) < 50 ? ['↓ Slow', false] : ['✓ Normal', true]) : null) },
  { key: 'temp', label: 'Temperature', unit: '°C', value: '37.1', check: (v) => (v ? (num(v) >= 37.8 ? ['↑ Fever', false] : ['✓ Normal', true]) : null) },
  { key: 'ox', label: 'Oxygen', unit: '%', value: '97', check: (v) => (v ? (num(v) < 94 ? ['↓ Low', false] : ['✓ Normal', true]) : null) },
  { key: 'breath', label: 'Breathing', unit: 'per min', value: '22', check: (v) => (v ? (num(v) > 20 ? ['↑ A bit fast', false] : ['✓ Normal', true]) : null) },
  { key: 'weight', label: 'Weight', unit: 'kg', value: '', check: (v) => (v ? ['✓ Saved', true] : null) },
]

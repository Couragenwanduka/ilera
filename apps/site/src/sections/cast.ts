import type { Look } from './Person'

// The demo hospital's people, with the colour of the screens they use.
export const PEOPLE = {
  funke: { name: 'Funke Ade', role: 'Nurse in charge, Ward 2', colour: '#0F6B62', look: { skin: '#8D5524', hair: 'wrap', wrapColour: '#0F6B62', top: '#0F6B62', tint: '#DDF1EE', extra: 'badge' } },
  okafor: { name: 'Dr Adaeze Okafor', role: 'Heart doctor', colour: '#1A2370', look: { skin: '#6B3E26', hair: 'locs', top: '#1A2370', tint: '#E4E8F8', extra: 'stethoscope' } },
  sani: { name: 'Sani Garba', role: 'Pharmacist', colour: '#6A2C5C', look: { skin: '#A0673F', hair: 'cap', top: '#6A2C5C', tint: '#F1E4EE', extra: 'coat' } },
  chidi: { name: 'Chidi Eze', role: 'Ambulance crew, AMB-2', colour: '#0E1624', look: { skin: '#5A3420', hair: 'short', top: '#18233A', tint: '#E1E4EF', extra: 'vest' } },
  toyin: { name: 'Toyin Bello', role: 'Operations', colour: '#15172A', look: { skin: '#7C4A2D', hair: 'puff', top: '#3A3D57', tint: '#EEF0F6' } },
  chiamaka: { name: 'Chiamaka Eze', role: 'Patient, reads Igbo', colour: '#D2691E', look: { skin: '#9C6644', hair: 'wrap', wrapColour: '#E0782F', top: '#F4A259', tint: '#FCE9DC' } },
} satisfies Record<string, { name: string; role: string; colour: string; look: Look }>

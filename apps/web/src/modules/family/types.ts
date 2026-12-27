export type Link = {
  id: string; personId: string; name: string; hospitalNumber: string | null; relation: string; status: 'ASKED' | 'ACTIVE' | 'DECLINED' | 'ENDED'
  askedAt: string; answeredAt: string | null; stay: string | null; ambulanceOnTheWay: boolean
}
export type Family = { iActFor: Link[]; actForMe: Link[]; waitingForMe: Link[] }
export type NewLink = { hospitalNumber: string; dateOfBirth: string; relation: string }
export type StayDay = { day: string; kobo: number; lines: string[] }
export type Stay = {
  memberId: string; name: string; ward: string; bed: string | null; admittedAt: string; day: number; dueKobo: number
  days: StayDay[]; consentsToSign: string[]
}

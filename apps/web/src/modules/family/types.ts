export type Link = {
  id: string; personId: string; name: string; hospitalNumber: string | null; relation: string; status: 'ASKED' | 'ACTIVE' | 'DECLINED' | 'ENDED'
  askedAt: string; answeredAt: string | null; stay: string | null; ambulanceOnTheWay: boolean; access: Access
}
/** What a link allows. The person acted for sets it. */
export type Access = { visits: boolean; bill: boolean; stay: boolean; ambulance: boolean }
export type Family = { iActFor: Link[]; actForMe: Link[]; waitingForMe: Link[] }
export type NewLink = { hospitalNumber: string; dateOfBirth: string; relation: string }
/** Amounts are null when the bill is not shared. */
export type StayDay = { day: string; kobo: number | null; lines: string[] }
export type Stay = {
  memberId: string; name: string; ward: string; bed: string | null; admittedAt: string; day: number; dueKobo: number | null
  days: StayDay[]; consentsToSign: string[]
}

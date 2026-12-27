export type NextVisit = { id: string; forName: string; forMe: boolean; date: string; time: string; doctor: string; department: string; status: string }
export type FamilyAlert = { memberId: string; name: string; kind: 'STAY' | 'AMBULANCE'; text: string }
export type Home = {
  firstName: string; nextVisit: NextVisit | null; newResults: number; dueKobo: number
  dosesTaken: number; dosesToday: number; readyToCollect: number; family: FamilyAlert[]
}

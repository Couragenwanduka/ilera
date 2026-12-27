export type DayReply = 'ON_WAY' | 'LATE' | 'CANT'
export type MyDayVisit = {
  appointmentId: string; time: string; doctor: string; department: string; reply: DayReply | null; minutesAway: number | null; updatedAt: string | null
}

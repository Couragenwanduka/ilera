export type Booking = { id: string; day: string; time: string; patient: string; hospitalNumber: string; reason: string | null; status: string }
export type Surgery = { id: string; startsAt: string; endsAt: string; procedure: string; theatre: string; patient: string; status: string }
export type TimeOff = { id: string; day: string; starts: string; ends: string; reason: string; bookingsInside: number }
export type Week = { from: string; to: string; startTime: string; endTime: string; bookings: Booking[]; surgeries: Surgery[]; timeOff: TimeOff[] }
export type NewTimeOff = { day: string; starts: string; ends: string; reason: string }

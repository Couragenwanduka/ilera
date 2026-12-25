// Dates and times are shown in Lagos time. The API sends dates as
// "2027-01-14" and times as "10:30:00".
const TZ = 'Africa/Lagos'

/** Today's date in Lagos as YYYY-MM-DD. */
export const lagosToday = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

const asNoon = (iso: string) => new Date(`${iso}T12:00:00Z`)

export const addDays = (iso: string, n: number): string => {
  const d = asNoon(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const weekday = (iso: string) => asNoon(iso).getUTCDay() // 0 Sunday

// Nigerian public holidays with fixed dates. Moving ones (Easter, Eid) are
// announced each year and would come from the hospital's own calendar.
const FIXED_HOLIDAYS = ['01-01', '05-01', '06-12', '10-01', '12-25', '12-26']
export const isHoliday = (iso: string) => FIXED_HOLIDAYS.includes(iso.slice(5))

/** The next `count` working days, starting tomorrow (the API only accepts future dates). */
export const nextWeekdays = (count: number, from = lagosToday()): string[] => {
  const out: string[] = []
  for (let d = addDays(from, 1); out.length < count; d = addDays(d, 1)) {
    if (weekday(d) !== 0 && weekday(d) !== 6 && !isHoliday(d)) out.push(d)
  }
  return out
}

export const dayParts = (iso: string) => {
  const d = asNoon(iso)
  return {
    dow: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
    num: d.getUTCDate(),
    long: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
  }
}

/** "10:30:00" -> "10:30" */
export const hhmm = (t: string) => t.slice(0, 5)

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** 30-minute slots from the doctor's start time up to (not including) the end time. */
export const slotsBetween = (start: string, end: string, step = 30): string[] => {
  const out: string[] = []
  for (let m = toMin(start); m + step <= toMin(end); m += step) out.push(fromMin(m))
  return out
}

/** "in 2 days", "tomorrow", "today" */
export const daysFromNow = (iso: string, today = lagosToday()): string => {
  const n = Math.round((asNoon(iso).getTime() - asNoon(today).getTime()) / 86_400_000)
  if (n <= 0) return 'today'
  if (n === 1) return 'tomorrow'
  return `in ${n} days`
}

/** "12 Jan, 10:30" in Lagos time, from an instant like "2027-01-12T09:30:00Z". */
export const lagosDayTime = (instant: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(instant))

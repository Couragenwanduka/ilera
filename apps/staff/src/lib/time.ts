// Dates are Lagos dates. The demo clock is fixed at 10:42 so the day looks the same every time.
export const NOW = '10:42'

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', ...opts }).format(d)

const shift = (days: number) => new Date(Date.now() + days * 86_400_000)

/** "Thu 24 Dec" for today plus `days`. */
export const dayLabel = (days = 0) => fmt(shift(days), { weekday: 'short', day: 'numeric', month: 'short' })

/** Today's Lagos date at noon UTC, so day maths never slips across midnight. */
const lagosNoon = () => new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())}T12:00:00Z`)

/** A day of this week: 0 is Monday. */
export const weekDay = (index: number) => {
  const today = lagosNoon()
  const mondayOffset = (today.getUTCDay() + 6) % 7
  const d = new Date(today.getTime() + (index - mondayOffset) * 86_400_000)
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d)
  return { short: f({ weekday: 'short' }), day: d.getUTCDate(), month: f({ month: 'long' }), isToday: index === mondayOffset }
}

/** 10.5 -> "10:30" */
export const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, '0') : '00'}`

// Good morning / afternoon / evening by the Lagos clock, as in the patient app.
export const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

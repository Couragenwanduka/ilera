

export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/** "10:41" in Lagos time from an ISO timestamp. */
export const lagosTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

/** Whole minutes since an ISO timestamp. */
export const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))

/** "9 Dec" in Lagos time. */
export const lagosDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short' }).format(new Date(iso))

/** "Mon 28 Dec" for a plain date such as 2026-12-28. */
export const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00Z`))

/** Whole days since, in Lagos. 0 for today. */
export const daysSince = (iso: string) => {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(d)
  return Math.round((Date.parse(day(new Date())) - Date.parse(day(new Date(iso)))) / 86_400_000)
}

/** "1991-04-03" → "03 · 04 · 1991", as the window reads it back. */
export const birthDate = (iso: string) => iso.split('-').reverse().join(' · ')

/** "Mon 28 Dec" in Lagos. */
export const lagosWeekday = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso))

/** Hours since midnight in Lagos, e.g. 14.5 for 14:30. */
export const lagosHour = (iso: string) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).split(':').map(Number)
  return h + m / 60
}

/** Whole minutes from one instant to another (or to now). */
export const minutesBetween = (from: string, to?: string | null) =>
  Math.max(0, Math.floor(((to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime()) / 60_000))

/** Whole minutes from now until then. 0 once it has passed. */
export const minutesUntil = (iso: string) => Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000))

/** Kobo to naira for display, e.g. 1250000 → "₦12,500". */
export const naira = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString('en-NG')}`

// The only place that reads environment variables. Defaults are the local dev ports.
export const STAFF_URL = import.meta.env.VITE_STAFF_URL ?? 'http://localhost:5190'
export const PATIENT_URL = import.meta.env.VITE_PATIENT_URL ?? 'http://localhost:5180'
export const USSD = '*1122#'

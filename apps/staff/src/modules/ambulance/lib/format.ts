import type { JobStatus, VanState } from '../types'

export const JOB_STATUS: Record<JobStatus, string> = {
  NEW: 'Waiting for a van', DISPATCHED: 'Van on the way', ON_SCENE: 'Crew with the patient', TRANSPORTING: 'Coming in',
  AT_HOSPITAL: 'At the door', CLOSED: 'Handed over', CANCELLED: 'Cancelled', PASSED_ON: 'Passed on',
}

export const VAN_STATE: Record<VanState, string> = {
  AVAILABLE: 'Free', ON_JOB: 'On a job', CLEANING: 'Being cleaned', OFF_ROAD: 'Off the road',
}

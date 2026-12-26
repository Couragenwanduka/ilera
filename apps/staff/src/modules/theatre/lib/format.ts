import type { CheckKey } from '../types'

export const CHECKS: Array<[CheckKey, string]> = [
  ['CONSENT', 'Consent signed'], ['FASTING', 'Nothing to eat since midnight'], ['BLOOD', 'Blood group and match'],
  ['ALLERGY_BAND', 'Allergy band on'], ['ANAESTHETIST', 'Anaesthetist has seen them'], ['SITE_MARKED', 'Site marked'],
]

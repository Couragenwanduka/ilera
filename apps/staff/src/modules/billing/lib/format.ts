import { naira } from '@ilera/ui'
import type { ChargeKind, PayMethod } from '../types'

/** Money from the API is in kobo. */
export const kobo = (k: number) => naira(k / 100)

export const CHARGE_KIND: Record<ChargeKind, string> = {
  VISIT: 'Clinic visits', LAB: 'Lab tests', MEDICINE: 'Medicines', BED_NIGHT: 'Ward beds', THEATRE_HOUR: 'Theatre', AMBULANCE: 'Ambulance',
}

export const PAY_METHOD: Record<PayMethod, string> = {
  CASH: 'Cash', CARD_AT_DESK: 'Card at the desk', TRANSFER_AT_DESK: 'Transfer at the desk', PAYSTACK: 'Paystack (online)', DEPOSIT: 'From a deposit',
}

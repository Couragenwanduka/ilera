import type { PayMethod } from '../types'

export const METHOD: Record<PayMethod, string> = {
  CASH: 'Cash at the desk', CARD_AT_DESK: 'Card at the desk', TRANSFER_AT_DESK: 'Transfer at the desk', PAYSTACK: 'Paid online',
}

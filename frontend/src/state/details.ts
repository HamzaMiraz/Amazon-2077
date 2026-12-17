import { createPersistentStore } from '../lib/persistentStore'
import type { PaymentMethod, ShippingAddress } from '../lib/types'

export interface CheckoutDetails {
  shippingAddress: ShippingAddress
  paymentMethod: PaymentMethod
}

// Saved as the customer types. The address is part of what the Idempotency-Key stands for, so it has to
// survive a page refresh for the key to be reused.
export const detailsStore = createPersistentStore<CheckoutDetails>('amazon2077.checkout-details', {
  shippingAddress: {
    fullName: 'Rahim Uddin',
    phone: '01712345678',
    addressLine: 'House 12, Road 5, Dhanmondi',
    city: 'Dhaka',
    notes: '',
  },
  paymentMethod: 'CashOnDelivery',
})

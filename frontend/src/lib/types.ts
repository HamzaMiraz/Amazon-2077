export interface Product {
  id: number
  name: string
  description: string
  category: string
  price: number
  /** The normal price while the product is on offer. */
  listPrice: number | null
  imageUrl: string
  stockQuantity: number
  highlights: string[]
  unitsSold: number
}

export interface StoreConfig {
  currency: string
  deliveryFee: number
  freeDeliveryThreshold: number
  maxQuantityPerItem: number
  reliabilityLabEnabled: boolean
}

export interface CartLine {
  productId: number
  quantity: number
}

export interface ShippingAddress {
  fullName: string
  phone: string
  addressLine: string
  city: string
  notes: string
}

export type PaymentMethod = 'CashOnDelivery' | 'OnlineDemo'

export interface OrderRequest {
  items: CartLine[]
  shippingAddress: ShippingAddress
  paymentMethod: PaymentMethod
}

export interface OrderItem {
  productId: number
  productName: string
  imageUrl: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface Order {
  orderId: string
  orderNumber: string
  status: string
  paymentMethod: PaymentMethod
  shippingAddress: Omit<ShippingAddress, 'notes'> & { notes: string | null }
  items: OrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  createdAt: string
  idempotencyKey: string
  isIdempotentReplay: boolean
}

export interface CheckoutStatus {
  status: 'NOT_FOUND' | 'PROCESSING' | 'COMPLETED'
  order: Order | null
}

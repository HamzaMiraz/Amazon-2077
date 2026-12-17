export const money = (amount: number) => `৳${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/** For cards and lists: long prices are shortened, e.g. ৳450 crore. The exact amount is used wherever you pay. */
export const shortMoney = (amount: number) => {
  const words = moneyInWords(amount)
  return words ? `৳${words.replace(' taka', '')}` : money(amount)
}

/** Spells out prices that are hard to read as digits, e.g. "450 crore". Null when the digits are clear enough. */
export function moneyInWords(amount: number) {
  if (amount < 10_000_000) return null
  const crore = amount / 10_000_000
  return crore >= 100_000
    ? `${(crore / 100_000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} lakh crore taka`
    : `${crore.toLocaleString('en-IN', { maximumFractionDigits: 2 })} crore taka`
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })

export const plural = (count: number, word: string) => `${count.toLocaleString('en-IN')} ${word}${count === 1 ? '' : 's'}`

export const paymentLabel = { CashOnDelivery: 'Cash on delivery', OnlineDemo: 'Card / Mobile banking (demo)' } as const

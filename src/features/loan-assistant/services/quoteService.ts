import type { PayrollFrequency } from '@/features/profile/profileData'

/**
 * Loan estimates, worked out in code from the plan's quote data (rate, fee, pay schedule). The chat never does math.
 * Payments are level and come out of every paycheck, so the per-paycheck figure follows the pay schedule on file.
 */
export const PAYCHECKS_PER_YEAR: Record<PayrollFrequency, number> = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 }

export interface QuoteInput {
  amount: number
  months: number
  ratePct: number
  originationFee: number
  payFrequency: PayrollFrequency
}

export interface LoanQuote extends QuoteInput {
  /** Same inputs give the same id, so a quote can be compared with the one the participant reviewed */
  id: string
  payments: number
  perPaycheck: number
  totalInterest: number
  totalRepaid: number
  /** What lands in the bank: the amount less the one-time fee */
  netProceeds: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function quoteLoan(input: QuoteInput): LoanQuote {
  const perYear = PAYCHECKS_PER_YEAR[input.payFrequency]
  const payments = Math.round((input.months / 12) * perYear)
  const r = input.ratePct / 100 / perYear
  const raw = r === 0 ? input.amount / payments : (input.amount * r) / (1 - Math.pow(1 + r, -payments))
  const perPaycheck = round2(raw)
  const totalRepaid = round2(raw * payments)
  return {
    ...input,
    id: [input.amount, input.months, input.ratePct, input.originationFee, input.payFrequency].join('|'),
    payments,
    perPaycheck,
    totalInterest: round2(totalRepaid - input.amount),
    totalRepaid,
    netProceeds: round2(input.amount - input.originationFee),
  }
}

export type QuoteField = 'amount' | 'months' | 'ratePct' | 'perPaycheck' | 'totalInterest' | 'netProceeds' | 'originationFee'

export interface QuoteChange {
  field: QuoteField
  from: number
  to: number
}

const COMPARED: QuoteField[] = ['amount', 'months', 'ratePct', 'originationFee', 'perPaycheck', 'totalInterest', 'netProceeds']

/** What differs between two quotes, field by field, for the "what changed" note */
export function quoteChanges(before: LoanQuote, after: LoanQuote): QuoteChange[] {
  return COMPARED.filter((f) => before[f] !== after[f]).map((field) => ({ field, from: before[field], to: after[field] }))
}

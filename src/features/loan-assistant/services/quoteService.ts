import type { PayrollFrequency } from '@/features/profile/profileData'

/**
 * Loan estimates, worked out in code from the plan's quote data (rate, fees, pay schedule). The chat never does math.
 * The plan's fees are added to the loan, so the participant receives the full amount and repays the amount plus fees.
 * Payments are level and come out of every paycheck, so the per-paycheck figure follows the pay schedule on file.
 */
export const PAYCHECKS_PER_YEAR: Record<PayrollFrequency, number> = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 }

export interface QuoteInput {
  amount: number
  months: number
  ratePct: number
  /** The plan's fees, added together */
  fees: number
  payFrequency: PayrollFrequency
}

export interface LoanQuote extends QuoteInput {
  /** Same inputs give the same id, so a quote can be compared with the one the participant reviewed */
  id: string
  /** What is borrowed and repaid: the amount plus the fees */
  gross: number
  payments: number
  perPaycheck: number
  totalInterest: number
  totalRepaid: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function quoteLoan(input: QuoteInput): LoanQuote {
  const perYear = PAYCHECKS_PER_YEAR[input.payFrequency]
  const payments = Math.round((input.months / 12) * perYear)
  const gross = round2(input.amount + input.fees)
  const r = input.ratePct / 100 / perYear
  const raw = r === 0 ? gross / payments : (gross * r) / (1 - Math.pow(1 + r, -payments))
  const perPaycheck = round2(raw)
  const totalRepaid = round2(raw * payments)
  return {
    ...input,
    id: [input.amount, input.months, input.ratePct, input.fees, input.payFrequency].join('|'),
    gross,
    payments,
    perPaycheck,
    totalInterest: round2(totalRepaid - gross),
    totalRepaid,
  }
}

export type QuoteField = 'amount' | 'months' | 'ratePct' | 'fees' | 'gross' | 'perPaycheck' | 'totalInterest'

export interface QuoteChange {
  field: QuoteField
  from: number
  to: number
}

const COMPARED: QuoteField[] = ['amount', 'months', 'ratePct', 'fees', 'gross', 'perPaycheck', 'totalInterest']

/** What differs between two quotes, field by field, for the "what changed" note */
export function quoteChanges(before: LoanQuote, after: LoanQuote): QuoteChange[] {
  return COMPARED.filter((f) => before[f] !== after[f]).map((field) => ({ field, from: before[field], to: after[field] }))
}

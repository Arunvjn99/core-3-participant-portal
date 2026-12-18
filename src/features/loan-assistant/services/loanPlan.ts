/**
 * The fictional 401(k) plan the Loan Assistant checks, with the same details as the plan's loan request page in the
 * CORE participant portal prototype: its name and ID, the participant's balances, the loan types and how long each
 * can run, the rate, the fees, where the money goes and the document the plan needs. Fictional data only.
 */

export type LoanType = 'personal' | 'home' | 'educational'
export type FeeId = 'transaction' | 'tpa' | 'eft' | 'redemption'

export const LOAN_PLAN = {
  name: 'LendGuard Employees Savings and Retirement 401(k) Plan',
  id: '124542',
  /** The participant's balances in the plan */
  balance: 87_166,
  vested: 79_150,
  /** The most anyone can borrow: the lesser of this share of the vested balance and the cap, less what is owed */
  vestedShare: 0.5,
  cap: 50_000,
  minAmount: 300,
  /** Fixed yearly rate, the same for every loan type */
  ratePct: 8,
  /** Loan types in the plan's order, with the longest term each allows */
  types: [
    { id: 'personal', maxMonths: 60 },
    { id: 'home', maxMonths: 180 },
    { id: 'educational', maxMonths: 120 },
  ] as { id: LoanType; maxMonths: number }[],
  /** Fees, added to the loan: the participant receives the full amount they ask for */
  fees: [
    { id: 'transaction', amount: 4 },
    { id: 'tpa', amount: 2 },
    { id: 'eft', amount: 2 },
    { id: 'redemption', amount: 2 },
  ] as { id: FeeId; amount: number }[],
  processingDays: 10,
  /** Where the money goes: the bank account on file, by electronic funds transfer */
  payout: { bankName: 'Bank of America', last4: '876' },
  openLoans: 0,
  outstanding: 0,
} as const

/** Whole-year terms a loan type allows, in months */
export const termsFor = (maxMonths: number) => Array.from({ length: Math.floor(maxMonths / 12) }, (_, i) => (i + 1) * 12)

/** What the plan lets this participant borrow */
export function planLoanLimit(vested: number, outstanding: number) {
  const limit = Math.min(vested * LOAN_PLAN.vestedShare, LOAN_PLAN.cap)
  return { limit, available: Math.max(0, limit - outstanding) }
}

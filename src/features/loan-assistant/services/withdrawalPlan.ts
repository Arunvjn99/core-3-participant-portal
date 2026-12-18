import { LOAN_PLAN } from './loanPlan'

/**
 * The fictional 401(k) plan's withdrawal rules, as its own withdrawal request shows them (LendGuard Employees Savings
 * and Retirement 401(k) Plan, Plan ID 124542): seven withdrawal types, each paid as one payment, from $10 up to the
 * vested balance; 20% federal and 0% state tax withheld; a $5 fee for the payment (EFT or check) and a $50 withdrawal
 * fee; taken pro-rata from every source; and three forms to sign through Docusign. It holds rules and does arithmetic
 * only: it never picks a type, an amount or a payment, and never approves anything.
 */

export type WdType = 'in_service' | 'rmd' | 'separation' | 'hardship' | 'permissible' | 'force_out' | 'qbad'
export type WdPayment = 'eft' | 'check'
export type WdDocument = 'spousal_consent' | 'election' | 'w4r'

/** Why a type isn't open to the participant */
export type WdClosed = 'separation' | 'rmd'

export const WITHDRAWAL_PLAN = {
  /** In the plan's order */
  types: ['in_service', 'rmd', 'separation', 'hardship', 'permissible', 'force_out', 'qbad'] as WdType[],
  minAmount: 10,
  /** A birth or adoption distribution is capped per child */
  qbadMax: 5_000,
  rmdAge: 73,
  federalPct: 20,
  statePct: 0,
  paymentFee: { eft: 5, check: 5 } as Record<WdPayment, number>,
  withdrawalFee: 50,
  /** Money types the withdrawal is taken from, pro-rata */
  sources: 11,
  documents: [
    { id: 'spousal_consent', optional: false },
    { id: 'election', optional: false },
    { id: 'w4r', optional: true },
  ] as { id: WdDocument; optional: boolean }[],
  balance: LOAN_PLAN.balance,
  vested: LOAN_PLAN.vested,
}

export interface WdTypeRule {
  id: WdType
  open: boolean
  /** The most this type allows, when it's open */
  max: number
  closed?: WdClosed
}

/** Which types are open to someone still working at this age, and how much each allows */
export function wdTypes(age: number, employed: boolean, vested = WITHDRAWAL_PLAN.vested): WdTypeRule[] {
  return WITHDRAWAL_PLAN.types.map((id) => {
    if (id === 'separation' && employed) return { id, open: false, max: 0, closed: 'separation' }
    if (id === 'rmd' && (employed || age < WITHDRAWAL_PLAN.rmdAge)) return { id, open: false, max: 0, closed: 'rmd' }
    return { id, open: true, max: id === 'qbad' ? Math.min(WITHDRAWAL_PLAN.qbadMax, vested) : vested }
  })
}

export interface WdQuote {
  gross: number
  federal: number
  state: number
  paymentFee: number
  withdrawalFee: number
  /** Taxes and fees together */
  deductions: number
  net: number
}

const cents = (n: number) => Math.round(n * 100) / 100

/** The estimate for an amount and a payment: taxes withheld and fees, then what the participant receives */
export function wdQuote(amount: number, payment: WdPayment): WdQuote {
  const federal = cents((amount * WITHDRAWAL_PLAN.federalPct) / 100)
  const state = cents((amount * WITHDRAWAL_PLAN.statePct) / 100)
  const paymentFee = WITHDRAWAL_PLAN.paymentFee[payment]
  const withdrawalFee = WITHDRAWAL_PLAN.withdrawalFee
  const deductions = cents(federal + state + paymentFee + withdrawalFee)
  return { gross: amount, federal, state, paymentFee, withdrawalFee, deductions, net: cents(Math.max(0, amount - deductions)) }
}

/** Round amounts to offer as quick replies, within what the type allows */
export const wdPresets = (max: number) => [1_000, 2_500, 5_000, 10_000].filter((n) => n >= WITHDRAWAL_PLAN.minAmount && n < max)

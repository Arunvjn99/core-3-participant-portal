import { planAccount, sourceBalances, type SourceId } from '@/features/portfolio/portfolioData'
import { activeLoans } from '../planLoans'
import { getAppDateLocale } from '@/lib/dateLocale'

/**
 * The one place the Transaction Center and every transaction flow get their numbers and plan rules from, so a figure
 * shown on the center (what you can borrow, what you can withdraw) is the same figure the flow starts from.
 * SAMPLE PLAN RULES: illustrative, in line with common 401(k) plans; replace with the plan's real rules when wired.
 */

/** The 401(k) every transaction acts on: the same account, balance and vested amount the dashboard shows */
export const txPlan = () => planAccount()

const round2 = (n: number) => Math.round(n * 100) / 100

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const USD_CENTS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Dollars as the portal shows them: whole dollars unless `cents` */
export const usd = (n: number, cents = false) => (cents ? USD_CENTS : USD).format(n)
const floorTo = (n: number, step: number) => Math.floor(n / step) * step

/* ───────────────────────── Loans ───────────────────────── */

export type LoanKind = 'general' | 'residential'

export const LOAN_RULES = {
  /** Loans that can be open at once */
  maxLoans: 3,
  minAmount: 1_000,
  /** Amounts go up in steps of this */
  step: 100,
  /** IRS limit before outstanding loans are taken off */
  cap: 50_000,
  /** Share of the vested balance that can be borrowed */
  vestedShare: 0.5,
  /** Fixed yearly rate, prime + 1% */
  ratePct: 8.5,
  /** One-time fee, taken from the loan */
  originationFee: 50,
  /** Business days from approval to money in the bank */
  processingDays: '3–5',
  terms: {
    general: { minMonths: 12, maxMonths: 60 },
    residential: { minMonths: 12, maxMonths: 180 },
  } satisfies Record<LoanKind, { minMonths: number; maxMonths: number }>,
  /** Payments come out of each monthly paycheck on this day */
  paymentDay: 15,
} as const

export interface LoanAvailability {
  /** Most that can be borrowed now, rounded down to the step */
  available: number
  /** Before outstanding loans are taken off: the lesser of half the vested balance and $50,000 */
  limit: number
  outstanding: number
  openLoans: number
  maxLoans: number
  canBorrow: boolean
}

export function loanAvailability(now: number = Date.now()): LoanAvailability {
  const loans = activeLoans(now)
  const outstanding = round2(loans.reduce((s, l) => s + l.balance, 0))
  const limit = Math.min(txPlan().vested * LOAN_RULES.vestedShare, LOAN_RULES.cap)
  const available = Math.max(0, floorTo(limit - outstanding, LOAN_RULES.step))
  return {
    available,
    limit,
    outstanding,
    openLoans: loans.length,
    maxLoans: LOAN_RULES.maxLoans,
    canBorrow: loans.length < LOAN_RULES.maxLoans && available >= LOAN_RULES.minAmount,
  }
}

/** Level monthly payment for an amount at the plan rate */
export function loanPayment(amount: number, months: number, ratePct: number = LOAN_RULES.ratePct) {
  const r = ratePct / 100 / 12
  const payment = r === 0 ? amount / months : (amount * r) / (1 - Math.pow(1 + r, -months))
  const total = payment * months
  return { payment: round2(payment), totalInterest: round2(total - amount), totalPaid: round2(total) }
}

/** First payment: the paycheck on the 15th at least three weeks out */
export function firstLoanPaymentDate(now: number = Date.now()): Date {
  const d = new Date(now)
  const target = new Date(d.getFullYear(), d.getMonth(), LOAN_RULES.paymentDay)
  while (target.getTime() - now < 21 * 86_400_000) target.setMonth(target.getMonth() + 1)
  return target
}

/** Last payment of a loan of `months` monthly payments */
export function lastLoanPaymentDate(months: number, now: number = Date.now()): Date {
  const d = firstLoanPaymentDate(now)
  d.setMonth(d.getMonth() + months - 1)
  return d
}

/** Terms offered in the term picker, in months */
export const LOAN_TERM_CHOICES: Record<LoanKind, number[]> = {
  general: [12, 24, 36, 48, 60],
  residential: [60, 120, 180],
}

/* ───────────────────────── Withdrawals ───────────────────────── */

export type WithdrawalKind = 'hardship' | 'rollover_aftertax' | 'age_59' | 'separation'
export type HardshipReason = 'medical' | 'home_purchase' | 'eviction' | 'education' | 'funeral' | 'disaster' | 'home_repair'

export const HARDSHIP_REASONS: HardshipReason[] = ['medical', 'home_purchase', 'eviction', 'education', 'funeral', 'disaster', 'home_repair']

export const WITHDRAWAL_RULES = {
  minAmount: 500,
  /** Federal income tax withheld from the taxable part, by kind (cash-outs of rollover-eligible money must withhold 20%) */
  federalPct: { hardship: 10, rollover_aftertax: 20, age_59: 20, separation: 20 } satisfies Record<WithdrawalKind, number>,
  /** Default state withholding; the participant can change it */
  statePct: 5,
  /** IRS additional tax before age 59½; owed when filing, not withheld */
  earlyPenaltyPct: 10,
  earlyPenaltyAge: 59.5,
} as const

const sum = (b: Record<SourceId, number>, ids: SourceId[]) => round2(ids.reduce((s, id) => s + b[id], 0))

export interface WithdrawalOption {
  kind: WithdrawalKind
  eligible: boolean
  /** Most that can be taken under this kind */
  max: number
  /** For kinds not yet open: the age it opens at */
  opensAtAge?: number
}

/** What a participant who is still working can take out, and how much */
export function withdrawalOptions(age: number): WithdrawalOption[] {
  const b = sourceBalances()
  // Your own contributions are always fully vested; after-tax and rolled-in money can be taken at any time
  const own = sum(b, ['preTax', 'roth', 'catchUp'])
  const anytime = sum(b, ['afterTax', 'rollover', 'rolloverRoth'])
  const enough = (max: number) => max >= WITHDRAWAL_RULES.minAmount
  const hardship = floorTo(own, 100)
  const rollover = floorTo(anytime, 100)
  const atAge = separationAvailable()
  return [
    { kind: 'hardship', eligible: enough(hardship), max: hardship },
    { kind: 'rollover_aftertax', eligible: enough(rollover), max: rollover },
    { kind: 'age_59', eligible: age >= WITHDRAWAL_RULES.earlyPenaltyAge && enough(atAge), max: atAge, opensAtAge: WITHDRAWAL_RULES.earlyPenaltyAge },
  ]
}

/** Money already taxed going in (Roth and after-tax contributions) comes out without income tax */
const TAX_FREE: SourceId[] = ['roth', 'afterTax', 'rolloverRoth']
const KIND_SOURCES: Record<WithdrawalKind, SourceId[] | 'all'> = {
  hardship: ['preTax', 'roth', 'catchUp'],
  rollover_aftertax: ['afterTax', 'rollover', 'rolloverRoth'],
  age_59: 'all',
  separation: 'all',
}

/** Share of a withdrawal that is taxable, in %. Withdrawals come from each source in proportion to its balance. */
export function taxablePctFor(kind: WithdrawalKind): number {
  const b = sourceBalances()
  const src = KIND_SOURCES[kind]
  const ids = src === 'all' ? (Object.keys(b) as SourceId[]) : src
  const total = sum(b, ids)
  const taxable = sum(b, ids.filter((id) => !TAX_FREE.includes(id)))
  return total > 0 ? Math.round((taxable / total) * 1000) / 10 : 100
}

/** After leaving the company, the whole vested balance less any unpaid loans */
export function separationAvailable(): number {
  return Math.max(0, floorTo(txPlan().vested - loanAvailability().outstanding, 100))
}

export type LeavingOption = 'roll_ira' | 'stay' | 'move_plan' | 'cash'
export const LEAVING_OPTIONS: LeavingOption[] = ['roll_ira', 'stay', 'move_plan', 'cash']

/** Estimated taxes on a withdrawal. `taxablePct` is the share of the money that is taxable (Roth and after-tax money is not). */
export function withdrawalTaxes(
  gross: number,
  kind: WithdrawalKind,
  age: number,
  statePct: number = WITHDRAWAL_RULES.statePct,
  taxablePct: number = taxablePctFor(kind),
) {
  const taxable = (gross * taxablePct) / 100
  const federal = round2((taxable * WITHDRAWAL_RULES.federalPct[kind]) / 100)
  const state = round2((taxable * statePct) / 100)
  const penalty = age < WITHDRAWAL_RULES.earlyPenaltyAge ? round2((taxable * WITHDRAWAL_RULES.earlyPenaltyPct) / 100) : 0
  return { federal, state, penalty, net: round2(gross - federal - state) }
}

/** Gross amount to take out so that `net` lands in your account after withholding */
export function grossForNet(net: number, kind: WithdrawalKind, statePct: number = WITHDRAWAL_RULES.statePct, taxablePct: number = taxablePctFor(kind)) {
  const keep = 1 - ((taxablePct / 100) * (WITHDRAWAL_RULES.federalPct[kind] + statePct)) / 100
  return Math.ceil(net / keep)
}

/* ───────────────────────── Paying you ───────────────────────── */

export type PayoutMethod = 'eft' | 'check'

/** The bank account and address on file. SAMPLE DATA. */
export const ON_FILE = {
  bank: { name: 'Chase', last4: '1234', type: 'checking' as const },
  address: { line1: '742 Evergreen Terrace', city: 'Springfield', state: 'IL', zip: '62704' },
}

/** Business days for money to arrive, by method */
export const PAYOUT_DAYS: Record<PayoutMethod, string> = { eft: '2–3', check: '7–10' }

/* ───────────────────────── Moving investments ───────────────────────── */

/** When trades are placed: the next market close. One source with the request timeline. */
export { nextMarketClose } from '../tracking/stages'

/* ───────────────────────── Rollovers in ───────────────────────── */

export type RolloverFrom = 'former_401k' | 'former_403b' | 'former_457' | 'trad_ira'
export type RolloverMoney = 'pre_tax' | 'roth' | 'after_tax' | 'unsure'

export const ROLLOVER_FROM: RolloverFrom[] = ['former_401k', 'former_403b', 'former_457', 'trad_ira']
export const ROLLOVER_MONEY: RolloverMoney[] = ['pre_tax', 'roth', 'after_tax', 'unsure']

/** Who checks are made out to, and where they go */
export const ROLLOVER_PAYEE = {
  payTo: 'EverVest Trust Company',
  mailTo: ['EverVest Rollover Processing', 'PO Box 4021', 'Des Moines, IA 50306'],
}

/** A short tracking number for a request, e.g. RO-7K3F9A */
export function trackingRef(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

/* ───────────────────────── Dates ───────────────────────── */

/** A date as the portal shows it, in the participant's language: "Jan 15, 2027" / "15 ene 2027" */
export function txDate(d: Date | number, withYear = true): string {
  return new Date(d).toLocaleDateString(getAppDateLocale(), { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) })
}

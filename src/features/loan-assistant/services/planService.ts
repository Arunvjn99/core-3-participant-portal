import type { PayrollFrequency } from '@/features/profile/profileData'
import { HARDSHIP_REASONS, LOAN_RULES, WITHDRAWAL_RULES, type HardshipReason, type WithdrawalKind } from '@/features/transactions/tx/txData'
import type { Scenario } from '../scenarios'
import { LOAN_PLAN, termsFor, type FeeId, type LoanType } from './loanPlan'

/**
 * The fictional plan record service. It answers only what a loan or withdrawal request needs, from the participant's
 * record and the plan's rules, and it never decides anything: no amounts, no types, no terms, no approvals.
 * Loans follow the fictional 401(k) plan in loanPlan; withdrawals follow the same rules as the manual withdrawal flow.
 */

/** What the portal already holds about the signed-in participant. Fictional. */
export interface ParticipantRecord {
  firstName: string
  fullName: string
  /** Verified pay schedule from the profile; undefined when missing */
  payFrequency?: PayrollFrequency
  age: number
  /** Plan balance, and the part of it that is vested */
  balance: number
  vested: number
  /** Already worked out by the plan: the lesser of half the vested balance and $50,000, less what is owed */
  loanLimit: number
  loanAvailable: number
  openLoans: number
  outstanding: number
  payout: { bankName: string; last4: string }
  /** The mailing address on file, in one line, for a check */
  address?: string
  /** Most that can be taken out under each withdrawal type, before the plan's rules are applied */
  withdrawalMax: Record<Exclude<WithdrawalKind, 'separation'>, number>
}

/** Records that need the participant's permission before they are read */
export type Permission = 'hr_marital_status'

export type DisclosureId = 'fixed_rate' | 'payroll' | 'paystubs' | 'missed' | 'leave_job' | 'not_approved'

export type LoanCheckId = 'offered' | 'limit' | 'existing' | 'terms' | 'pay_schedule' | 'payout' | 'documents'

/** The order the assistant checks things in, and the order the chat lists them */
export const LOAN_CHECKS: LoanCheckId[] = ['offered', 'limit', 'existing', 'terms', 'pay_schedule', 'payout', 'documents']

export interface LoanTypeTerms {
  id: LoanType
  /** Whole-year terms this type allows, in months */
  termsMonths: number[]
}

export interface PlanFee {
  id: FeeId
  amount: number
}

export interface LoanLookup {
  ok: true
  minAmount: number
  maxAmount: number
  limit: number
  step: number
  openLoans: number
  maxLoans: number
  outstanding: number
  /** The loan types the plan offers, in its order, and the terms each allows */
  types: LoanTypeTerms[]
  ratePct: number
  fees: PlanFee[]
  processingDays: number
  payFrequency: PayrollFrequency
  payout: { bankName: string; last4: string }
  disclosures: DisclosureId[]
  signatureRequired: boolean
  spousalConsentRequired: boolean
  /** What was looked up, in order, for the checks card */
  checks: LoanCheckId[]
}

export type LoanStop =
  | { ok: false; reason: 'needs_permission'; permission: Permission }
  | { ok: false; reason: 'conflict'; field: 'pay_frequency'; profile: PayrollFrequency; payroll: PayrollFrequency }
  | { ok: false; reason: 'missing'; field: 'pay_frequency' }
  | { ok: false; reason: 'not_available'; why: 'max_loans' | 'too_little'; openLoans: number; maxLoans: number; outstanding: number }

/** Loans in the plan: types, rate, fees and documents. Lookups read from here, never the chat. */
export const PLAN_LOANS = {
  offered: true,
  name: LOAN_PLAN.name,
  id: LOAN_PLAN.id,
  minAmount: LOAN_PLAN.minAmount,
  step: 1,
  maxLoans: LOAN_RULES.maxLoans,
  ratePct: LOAN_PLAN.ratePct,
  types: LOAN_PLAN.types.map((t): LoanTypeTerms => ({ id: t.id, termsMonths: termsFor(t.maxMonths) })),
  fees: LOAN_PLAN.fees.map((f): PlanFee => ({ ...f })),
  processingDays: LOAN_PLAN.processingDays,
  disclosures: ['fixed_rate', 'payroll', 'paystubs', 'missed', 'leave_job', 'not_approved'] as DisclosureId[],
} as const

/** The fees on a loan, added together */
export const feesTotal = (fees: readonly PlanFee[]) => fees.reduce((n, f) => n + f.amount, 0)

/** The terms a loan type allows; none until a type is chosen */
export const termsOf = (L: Pick<LoanLookup, 'types'>, type: LoanType | undefined) => L.types.find((t) => t.id === type)?.termsMonths ?? []

/** Records the plan needs before it can quote, given the scenario's rules */
export function permissionsNeeded(scenario: Scenario): Permission[] {
  return scenario.spousalConsentRule ? ['hr_marital_status'] : []
}

/** The plan's loan rate right now. In the changed-quote demo a rate update lands after the first review. */
export function currentLoanRate(scenario: Scenario, phase: 'lookup' | 'confirm'): number {
  return phase === 'confirm' && scenario.rateUpdatePct !== undefined ? scenario.rateUpdatePct : PLAN_LOANS.ratePct
}

const copyTypes = () => PLAN_LOANS.types.map((t) => ({ id: t.id, termsMonths: [...t.termsMonths] }))
const copyFees = () => PLAN_LOANS.fees.map((f) => ({ ...f }))

/**
 * Everything a loan request needs, read once. Stops (does not guess) when a record that needs permission has not been
 * allowed, or when the pay schedule is missing or the profile and payroll disagree.
 */
export function lookupLoan(record: ParticipantRecord, scenario: Scenario, granted: readonly Permission[]): LoanLookup | LoanStop {
  for (const p of permissionsNeeded(scenario)) if (!granted.includes(p)) return { ok: false, reason: 'needs_permission', permission: p }

  if (!record.payFrequency) return { ok: false, reason: 'missing', field: 'pay_frequency' }
  const payroll = scenario.payrollFrequency ?? record.payFrequency
  if (payroll !== record.payFrequency) return { ok: false, reason: 'conflict', field: 'pay_frequency', profile: record.payFrequency, payroll }

  const tooMany = record.openLoans >= PLAN_LOANS.maxLoans
  if (!PLAN_LOANS.offered || tooMany || record.loanAvailable < PLAN_LOANS.minAmount)
    return {
      ok: false,
      reason: 'not_available',
      why: tooMany ? 'max_loans' : 'too_little',
      openLoans: record.openLoans,
      maxLoans: PLAN_LOANS.maxLoans,
      outstanding: record.outstanding,
    }

  const married = granted.includes('hr_marital_status') && scenario.hrMaritalStatus === 'married'
  return {
    ok: true,
    minAmount: PLAN_LOANS.minAmount,
    maxAmount: record.loanAvailable,
    limit: record.loanLimit,
    step: PLAN_LOANS.step,
    openLoans: record.openLoans,
    maxLoans: PLAN_LOANS.maxLoans,
    outstanding: record.outstanding,
    types: copyTypes(),
    ratePct: currentLoanRate(scenario, 'lookup'),
    fees: copyFees(),
    processingDays: PLAN_LOANS.processingDays,
    payFrequency: record.payFrequency,
    payout: record.payout,
    disclosures: [...PLAN_LOANS.disclosures],
    signatureRequired: scenario.signatureRequired,
    spousalConsentRequired: scenario.spousalConsentRule && married,
    checks: [...LOAN_CHECKS],
  }
}

/**
 * What each check found, for the chat to show beside it: the plan's rules and the details on file, read once when
 * the checks start. Shown as found; nothing here is a choice or a suggestion.
 */
export interface LoanFacts {
  planName: string
  planId: string
  balance: number
  vested: number
  available: number
  limit: number
  outstanding: number
  openLoans: number
  maxLoans: number
  minAmount: number
  types: LoanTypeTerms[]
  ratePct: number
  fees: PlanFee[]
  processingDays: number
  /** The pay schedule in the profile, and in payroll when payroll says something else */
  payFrequency?: PayrollFrequency
  payrollFrequency?: PayrollFrequency
  payout: { bankName: string; last4: string }
  signatureRequired: boolean
  spousalConsentRule: boolean
}

export function loanFacts(record: ParticipantRecord, scenario: Scenario): LoanFacts {
  return {
    planName: PLAN_LOANS.name,
    planId: PLAN_LOANS.id,
    balance: record.balance,
    vested: record.vested,
    available: record.loanAvailable,
    limit: record.loanLimit,
    outstanding: record.outstanding,
    openLoans: record.openLoans,
    maxLoans: PLAN_LOANS.maxLoans,
    minAmount: PLAN_LOANS.minAmount,
    types: copyTypes(),
    ratePct: currentLoanRate(scenario, 'lookup'),
    fees: copyFees(),
    processingDays: PLAN_LOANS.processingDays,
    payFrequency: record.payFrequency,
    payrollFrequency: scenario.payrollFrequency ?? record.payFrequency,
    payout: record.payout,
    signatureRequired: scenario.signatureRequired,
    spousalConsentRule: scenario.spousalConsentRule,
  }
}

/** Where an amount sits against the plan's range */
export function amountStatus(amount: number, lookup: Pick<LoanLookup, 'minAmount' | 'maxAmount'>): 'ok' | 'below' | 'above' {
  if (!(amount >= lookup.minAmount)) return 'below'
  if (amount > lookup.maxAmount) return 'above'
  return 'ok'
}

/* ───────────────────────── Withdrawals ───────────────────────── */

export type InServiceKind = Exclude<WithdrawalKind, 'separation'>

export interface WithdrawalChoice {
  kind: InServiceKind
  available: boolean
  max: number
  /** The plan needs a reason before this one can go ahead */
  needsReason: boolean
  /** Why it is closed, in the plan's terms, when it is */
  blocked?: { rule: 'age'; opensAtAge: number; age: number } | { rule: 'too_little'; min: number }
}

export interface WithdrawalLookup {
  age: number
  choices: WithdrawalChoice[]
  reasons: HardshipReason[]
  checks: ('types' | 'age' | 'money')[]
}

/** Withdrawal types in the sample plan for someone still working, with what is open to this participant */
export function lookupWithdrawal(record: ParticipantRecord): WithdrawalLookup {
  const min = WITHDRAWAL_RULES.minAmount
  const kinds: InServiceKind[] = ['hardship', 'rollover_aftertax', 'age_59']
  const choices = kinds.map<WithdrawalChoice>((kind) => {
    const max = record.withdrawalMax[kind]
    if (kind === 'age_59' && record.age < WITHDRAWAL_RULES.earlyPenaltyAge)
      return { kind, available: false, max, needsReason: false, blocked: { rule: 'age', opensAtAge: WITHDRAWAL_RULES.earlyPenaltyAge, age: record.age } }
    if (max < min) return { kind, available: false, max, needsReason: kind === 'hardship', blocked: { rule: 'too_little', min } }
    return { kind, available: true, max, needsReason: kind === 'hardship' }
  })
  return { age: record.age, choices, reasons: [...HARDSHIP_REASONS], checks: ['types', 'age', 'money'] }
}

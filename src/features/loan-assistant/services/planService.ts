import type { PayrollFrequency } from '@/features/profile/profileData'
import { HARDSHIP_REASONS, LOAN_RULES, LOAN_TERM_CHOICES, WITHDRAWAL_RULES, type HardshipReason, type WithdrawalKind } from '@/features/transactions/tx/txData'
import type { Scenario } from '../scenarios'

/**
 * The fictional plan record service. It answers only what a loan or withdrawal request needs, from the participant's
 * record and the sample plan rules, and it never decides anything: no amounts, no terms, no approvals.
 * The rules are the same ones the manual loan and withdrawal flows use (txData), so both paths show the same numbers.
 */

/** What the portal already holds about the signed-in participant. Fictional. */
export interface ParticipantRecord {
  firstName: string
  fullName: string
  /** Verified pay schedule from the profile; undefined when missing */
  payFrequency?: PayrollFrequency
  age: number
  vested: number
  /** Already worked out by the plan: the lesser of half the vested balance and $50,000, less what is owed */
  loanLimit: number
  loanAvailable: number
  openLoans: number
  outstanding: number
  payout: { bankName: string; last4: string }
  /** Most that can be taken out under each withdrawal type, before the plan's rules are applied */
  withdrawalMax: Record<Exclude<WithdrawalKind, 'separation'>, number>
}

/** Records that need the participant's permission before they are read */
export type Permission = 'hr_marital_status'

export type DisclosureId = 'fixed_rate' | 'payroll' | 'leave_job' | 'interest_back' | 'not_approved'

export type LoanCheckId = 'offered' | 'limit' | 'existing' | 'terms' | 'pay_schedule' | 'documents'

export interface LoanLookup {
  ok: true
  minAmount: number
  maxAmount: number
  limit: number
  step: number
  openLoans: number
  maxLoans: number
  outstanding: number
  termsMonths: number[]
  ratePct: number
  originationFee: number
  payFrequency: PayrollFrequency
  payout: { bankName: string; last4: string }
  disclosures: DisclosureId[]
  signatureRequired: boolean
  spousalConsentRequired: boolean
  /** What was looked up, in order, for the lookup card */
  checks: LoanCheckId[]
}

export type LoanStop =
  | { ok: false; reason: 'needs_permission'; permission: Permission }
  | { ok: false; reason: 'conflict'; field: 'pay_frequency'; profile: PayrollFrequency; payroll: PayrollFrequency }
  | { ok: false; reason: 'missing'; field: 'pay_frequency' }
  | { ok: false; reason: 'not_available'; why: 'max_loans' | 'too_little'; openLoans: number; maxLoans: number; outstanding: number }

/** Loans in the sample plan: rate, fees and terms. Lookups read from here, never the chat. */
export const SAMPLE_LOAN_PLAN = {
  offered: true,
  minAmount: LOAN_RULES.minAmount,
  step: LOAN_RULES.step,
  maxLoans: LOAN_RULES.maxLoans,
  ratePct: LOAN_RULES.ratePct,
  originationFee: LOAN_RULES.originationFee,
  termsMonths: LOAN_TERM_CHOICES.general,
  disclosures: ['fixed_rate', 'payroll', 'leave_job', 'interest_back', 'not_approved'] as DisclosureId[],
} as const

/** Records the plan needs before it can quote, given the scenario's rules */
export function permissionsNeeded(scenario: Scenario): Permission[] {
  return scenario.spousalConsentRule ? ['hr_marital_status'] : []
}

/** The plan's loan rate right now. In the changed-quote demo a rate update lands after the first review. */
export function currentLoanRate(scenario: Scenario, phase: 'lookup' | 'confirm'): number {
  return phase === 'confirm' && scenario.rateUpdatePct !== undefined ? scenario.rateUpdatePct : SAMPLE_LOAN_PLAN.ratePct
}

/**
 * Everything a loan request needs, read once. Stops (does not guess) when a record that needs permission has not been
 * allowed, or when the pay schedule is missing or the profile and payroll disagree.
 */
export function lookupLoan(record: ParticipantRecord, scenario: Scenario, granted: readonly Permission[]): LoanLookup | LoanStop {
  for (const p of permissionsNeeded(scenario)) if (!granted.includes(p)) return { ok: false, reason: 'needs_permission', permission: p }

  if (!record.payFrequency) return { ok: false, reason: 'missing', field: 'pay_frequency' }
  const payroll = scenario.payrollFrequency ?? record.payFrequency
  if (payroll !== record.payFrequency) return { ok: false, reason: 'conflict', field: 'pay_frequency', profile: record.payFrequency, payroll }

  const tooMany = record.openLoans >= SAMPLE_LOAN_PLAN.maxLoans
  if (!SAMPLE_LOAN_PLAN.offered || tooMany || record.loanAvailable < SAMPLE_LOAN_PLAN.minAmount)
    return {
      ok: false,
      reason: 'not_available',
      why: tooMany ? 'max_loans' : 'too_little',
      openLoans: record.openLoans,
      maxLoans: SAMPLE_LOAN_PLAN.maxLoans,
      outstanding: record.outstanding,
    }

  const married = granted.includes('hr_marital_status') && scenario.hrMaritalStatus === 'married'
  return {
    ok: true,
    minAmount: SAMPLE_LOAN_PLAN.minAmount,
    maxAmount: record.loanAvailable,
    limit: record.loanLimit,
    step: SAMPLE_LOAN_PLAN.step,
    openLoans: record.openLoans,
    maxLoans: SAMPLE_LOAN_PLAN.maxLoans,
    outstanding: record.outstanding,
    termsMonths: [...SAMPLE_LOAN_PLAN.termsMonths],
    ratePct: currentLoanRate(scenario, 'lookup'),
    originationFee: SAMPLE_LOAN_PLAN.originationFee,
    payFrequency: record.payFrequency,
    payout: record.payout,
    disclosures: [...SAMPLE_LOAN_PLAN.disclosures],
    signatureRequired: scenario.signatureRequired,
    spousalConsentRequired: scenario.spousalConsentRule && married,
    checks: ['offered', 'limit', 'existing', 'terms', 'pay_schedule', 'documents'],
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

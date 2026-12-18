import { canConfirm, type LoanState, type WithdrawalStage } from './assistantStore'
import type { LoanCheckId } from './services/planService'
import { LOAN_PLAN, planLoanLimit } from './services/loanPlan'

/** Where one check stands */
export type CheckState = 'ok' | 'running' | 'waiting' | 'failed' | 'paused'

export const stateOf = (s: LoanState, c: LoanCheckId, i: number): CheckState => {
  if (s.checks.failedAt === c) return 'failed'
  if (s.checks.pausedAt === c) return 'paused'
  if (i < s.checks.done) return 'ok'
  if (s.stage === 'lookup' && i === s.checks.done) return 'running'
  return 'waiting'
}

/**
 * What the Loan Assistant's orb shows, from what the assistant is actually doing:
 * ready (the first question, nothing said yet) · checking (the plan checks are running) · input (waiting on the
 * participant's choice) · review (the estimate is ready to review) · working (sending, after Confirm) ·
 * submitted (the receipt is in) · stopped (something needs sorting out first). idle is a still orb.
 */
export type OrbMood = 'idle' | 'ready' | 'checking' | 'input' | 'review' | 'working' | 'submitted' | 'stopped'

/** The welcome: the first question, before the participant has said anything */
export const isWelcome = (s: LoanState) => s.stage === 'amount' && !s.log.some((e) => e.from === 'user')

export function moodOf(s: LoanState): Exclude<OrbMood, 'idle'> {
  switch (s.stage) {
    case 'idle':
    case 'lookup':
      return 'checking'
    case 'amount':
      return isWelcome(s) ? 'ready' : 'input'
    case 'permission':
    case 'type':
    case 'term':
      return 'input'
    case 'review':
      return 'review'
    case 'confirming':
    case 'submitting':
    case 'checking':
      return 'working'
    case 'receipt':
      return 'submitted'
    case 'stopped':
      return 'stopped'
  }
}

/** What still needs the participant, in order, as keys under assist.ws.panel */
export function needsOf(s: LoanState): string[] {
  switch (s.stage) {
    case 'amount':
      return ['need_amount']
    case 'permission':
      return ['need_permission']
    case 'type':
      return ['need_type', 'need_term']
    case 'term':
      return ['need_term']
    case 'review': {
      const needs: string[] = []
      if (s.lookup?.signatureRequired && !s.signedAt) needs.push('need_sign')
      if (!s.ack) needs.push('need_ack')
      needs.push(canConfirm(s) ? 'need_confirm_ready' : 'need_confirm')
      return needs
    }
    case 'receipt':
      return s.decision === 'awaiting_spousal_consent' ? ['need_spouse'] : []
    case 'stopped':
      return ['need_stopped']
    default:
      return []
  }
}

/**
 * Amounts offered as quick replies on the amount question: round figures the plan allows, none picked and none
 * larger than what's available. The participant can always type their own.
 */
export const AMOUNT_PRESETS = [1_000, 2_500, 5_000, 10_000].filter(
  (n) => n >= LOAN_PLAN.minAmount && n <= planLoanLimit(LOAN_PLAN.vested, LOAN_PLAN.outstanding).available,
)

/** The Withdrawal Assistant's blob, from where the withdrawal conversation is */
export function withdrawalMood(stage: WithdrawalStage): Exclude<OrbMood, 'idle'> {
  switch (stage) {
    case 'ask':
      return 'ready'
    case 'lookup':
      return 'checking'
    case 'options':
    case 'reason':
      return 'input'
    case 'ready':
      return 'review'
    case 'blocked':
      return 'stopped'
  }
}

import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import type { TFunction } from 'i18next'
import type { Deferral } from '@/features/plan/electionsData'
import { buildActivity } from '../../activityData'
import { PLAN_LOANS } from '../../planLoans'
import { buildTimeline, type TrackedTransaction } from '../../tracking/timeline'
import { txPlan } from '../txData'

/** A request's name as the participant reads it, in their language */
export function trackedLabel(t: TFunction, tx: TrackedTransaction): string {
  const fallback = t(`tx.center.type.${tx.type}`)
  return tx.labelKey ? t(tx.labelKey, { defaultValue: fallback }) : fallback
}

export type HistoryGroup = 'in' | 'out' | 'invest'
export type HistoryStatus = 'completed' | 'cancelled'

export interface HistoryRow {
  id: string
  at: number
  group: HistoryGroup
  /** i18n key, or a label already in the participant's language */
  label: { key: string } | { text: string }
  ref?: string
  /** Positive when money comes into the account, negative when it leaves; none for investment changes */
  amount?: number
  status: HistoryStatus
}

/**
 * One history for the account: contributions, repayments and dividends, plan loans as they were paid out, and every
 * request that has finished or was cancelled. Requests still on their way are in Your Requests instead.
 */
export function buildHistory(opts: {
  t: TFunction
  deferral: Deferral
  salary: number
  frequency: string
  tracked: TrackedTransaction[]
  now: number
}): HistoryRow[] {
  const { t, deferral, salary, frequency, tracked, now } = opts
  const rows: HistoryRow[] = []

  // A 457(b) they enrolled in has its own paycheck deductions
  const second = useEnrollmentDraftStore.getState().draftData.secondPlan
  const secondRate = second?.offered && second.enrolled ? second.rate : undefined
  for (const a of buildActivity({ deferral, salary, frequency, balance: txPlan().balance, now, secondRate })) {
    rows.push({ id: a.id, at: a.at, group: 'in', label: { key: `tx.center.activity.${a.kind}` }, amount: a.amount, status: 'completed' })
  }

  for (const loan of PLAN_LOANS) {
    rows.push({
      id: `loan-out-${loan.ref}`,
      at: new Date(`${loan.originated}T00:00:00`).getTime(),
      group: 'out',
      label: { key: `tx.center.label.loan_${loan.purpose}` },
      ref: loan.ref,
      amount: -loan.amount,
      status: 'completed',
    })
  }

  for (const tx of tracked) {
    const timeline = buildTimeline(tx, now)
    if (!tx.cancelledAt && !timeline.complete) continue
    const group: HistoryGroup = tx.type === 'loan' || tx.type === 'withdrawal' ? 'out' : tx.type === 'rollover' ? 'in' : 'invest'
    const signed = tx.amount == null || group === 'invest' ? undefined : group === 'out' ? -tx.amount : tx.amount
    rows.push({
      id: tx.id,
      at: tx.cancelledAt ?? timeline.expectedAt,
      group,
      label: { text: trackedLabel(t, tx) },
      ref: tx.ref,
      amount: group === 'invest' ? tx.amount : signed,
      status: tx.cancelledAt ? 'cancelled' : 'completed',
    })
  }

  return rows.filter((r) => r.at <= now).sort((a, b) => b.at - a.at)
}

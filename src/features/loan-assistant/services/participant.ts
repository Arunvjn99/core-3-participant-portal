import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { withdrawalOptions } from '@/features/transactions/tx/txData'
import { LOAN_PLAN, planLoanLimit } from './loanPlan'
import type { ParticipantRecord } from './planService'

/**
 * The signed-in (fictional) participant's record. The name, age and pay schedule come from the portal's profile, and
 * the withdrawal figures from the same data as the manual withdrawal flow. The loan side (balances, open loans, the
 * bank account on file) comes from the fictional 401(k) plan in loanPlan.
 */
export function readParticipantRecord(): ParticipantRecord {
  const { personal, employment } = useProfileStore.getState()
  const age = useEnrollmentDraftStore.getState().draftData?.personalization?.currentAge ?? 35
  const { limit, available } = planLoanLimit(LOAN_PLAN.vested, LOAN_PLAN.outstanding)
  const max = Object.fromEntries(withdrawalOptions(age).map((o) => [o.kind, o.max])) as ParticipantRecord['withdrawalMax']
  return {
    firstName: personal.firstName,
    fullName: `${personal.firstName} ${personal.lastName}`.trim(),
    payFrequency: employment.payrollFrequency,
    age,
    balance: LOAN_PLAN.balance,
    vested: LOAN_PLAN.vested,
    loanLimit: limit,
    loanAvailable: available,
    openLoans: LOAN_PLAN.openLoans,
    outstanding: LOAN_PLAN.outstanding,
    payout: { ...LOAN_PLAN.payout },
    address: [personal.address1, personal.address2, personal.city, [personal.state, personal.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    withdrawalMax: max,
  }
}

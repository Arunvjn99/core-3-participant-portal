import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { ON_FILE, loanAvailability, txPlan, withdrawalOptions } from '@/features/transactions/tx/txData'
import type { ParticipantRecord } from './planService'

/**
 * The signed-in (fictional) participant's record, read from what the portal already holds: the profile, the plan
 * account, open loans and the payout account on file. The same figures the dashboard and the manual flows show.
 */
export function readParticipantRecord(): ParticipantRecord {
  const { personal, employment } = useProfileStore.getState()
  const age = useEnrollmentDraftStore.getState().draftData?.personalization?.currentAge ?? 35
  const avail = loanAvailability()
  const max = Object.fromEntries(withdrawalOptions(age).map((o) => [o.kind, o.max])) as ParticipantRecord['withdrawalMax']
  return {
    firstName: personal.firstName,
    fullName: `${personal.firstName} ${personal.lastName}`.trim(),
    payFrequency: employment.payrollFrequency,
    age,
    vested: txPlan().vested,
    loanLimit: avail.limit,
    loanAvailable: avail.available,
    openLoans: avail.openLoans,
    outstanding: avail.outstanding,
    payout: { bankName: ON_FILE.bank.name, last4: ON_FILE.bank.last4 },
    withdrawalMax: max,
  }
}

import { useMemo } from 'react'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useEnrollment } from '@/core/hooks/useEnrollmentBridge'
import { buildQuickEnrollmentDefaults } from '@/features/enrollment/quickEnrollmentDefaults'
import { computeContributionLimits } from './limits'

/**
 * Remaining-limit view for the signed-in participant, based on their elected rate and salary.
 * Year-to-date is estimated from pay periods elapsed until a contribution-history source exists.
 */
export function useContributionLimits() {
  const draft = useEnrollmentDraftStore((s) => s.draftData)
  const { data } = useEnrollment()
  // Pre-tax + Roth: what counts toward the IRS limit and what the employer matches; after-tax counts for neither
  const matchable = (data.contributionPercent * (data.contributionSources.preTax + data.contributionSources.roth)) / 100
  return useMemo(() => {
    const d = buildQuickEnrollmentDefaults(draft)
    return computeContributionLimits({ salary: d.salary, contributionPercent: matchable, age: d.currentAge })
  }, [draft, matchable])
}

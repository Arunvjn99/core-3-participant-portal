import { useCallback, useMemo } from 'react'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useUser } from '@/core/hooks/useUser'
import { clampRetirementAge, startingSavings } from '@/features/enrollment/enrollmentMath'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { PERIODS, deferralPercents, type Deferral } from '@/features/plan/electionsData'
import { useProfileStore } from '@/features/profile/profileStore'

const round1 = (n: number) => Math.round(n * 10) / 10
const round2 = (n: number) => Math.round(n * 100) / 100

/** Pay periods a year, from the participant's payroll frequency */
const payPeriods = (frequency: string | undefined) => PERIODS[frequency ?? ''] ?? 12

/** The plan record's deferral as the rate and source shares the enrollment screens work in */
function viewOfDeferral(d: Deferral, salary: number, periods: number) {
  const p = deferralPercents(d, salary, periods)
  const share = (v: number) => (p.total > 0 ? (v / p.total) * 100 : 0)
  return {
    percent: round1(p.total),
    sources: p.total > 0 ? { preTax: share(p.preTax), roth: share(p.roth), afterTax: share(p.afterTax) } : { preTax: 100, roth: 0, afterTax: 0 },
  }
}

export interface EnrollmentFormData {
  plan: 'traditional' | 'roth' | null
  contributionPercent: number
  contributionSources: { preTax: number; roth: number; afterTax: number }
  autoIncrease: boolean
  autoIncreaseAmount: number
  autoIncreaseMax: number
  riskLevel: 'conservative' | 'balanced' | 'growth' | 'aggressive'
  useRecommendedPortfolio: boolean
  /** Fund ticker → percent when the participant built their own mix; null for the plan default */
  customAllocation: Record<string, number> | null
  agreedToTerms: boolean
  salary: number
  companyPlans: ('traditional' | 'roth')[]
  supportsAfterTax: boolean
}

export interface PersonalizationView {
  retirementAge: number
  currentAge: number
  retirementLocation: string
  currentSavings: number
  investmentComfort: string
  wizardCompleted: boolean
}

export function useEnrollment() {
  const store = useEnrollmentDraftStore()
  const { enrollmentStatus } = useUser()
  // Once enrolled, what they save comes from the plan record (the elections store) that enrollment wrote, so the
  // dashboard, readiness, Manage Plan, transactions and the assistant all show the same rates
  const enrolled = enrollmentStatus === 'complete'
  const deferral = useElectionsStore((s) => s.deferral)
  const autoInc = useElectionsStore((s) => s.autoIncrease)
  const frequency = useProfileStore((s) => s.employment.payrollFrequency)

  const personalization = useMemo<PersonalizationView>(() => {
    const d = store.draftData
    const currentAge = d?.personalization?.currentAge ?? 35
    return {
      retirementAge: clampRetirementAge(d?.personalization?.retirementAge ?? 65, currentAge),
      currentAge,
      retirementLocation: d?.personalization?.selectedLocation ?? '',
      currentSavings: startingSavings(d?.personalization?.savingsAmount),
      investmentComfort: 'balanced',
      wizardCompleted: true,
    }
  }, [store.draftData])

  const data = useMemo<EnrollmentFormData>(() => {
    const d = store.draftData
    const salary = d?.savings?.salary ?? d?.personalization?.salary ?? 85000
    const fromPlan = enrolled ? viewOfDeferral(deferral, salary, payPeriods(frequency)) : null
    return {
      plan: (d?.plan?.type ?? null) as 'traditional' | 'roth' | null,
      contributionPercent: d?.contribution?.percent ?? d?.contribution?.rate ?? 6,
      contributionSources: {
        preTax: d?.source?.preTax ?? 100,
        roth: d?.source?.roth ?? 0,
        afterTax: d?.source?.afterTax ?? 0,
      },
      autoIncrease: d?.autoIncrease?.enabled ?? false,
      autoIncreaseAmount: d?.autoIncrease?.amount ?? 1,
      autoIncreaseMax: d?.autoIncrease?.max ?? 15,
      riskLevel: (d?.investment?.riskLevel ?? 'balanced') as EnrollmentFormData['riskLevel'],
      useRecommendedPortfolio: d?.investment?.useRecommended ?? true,
      customAllocation: d?.investment?.customAllocation ?? null,
      agreedToTerms: d?.review?.agreed ?? false,
      salary,
      companyPlans: ['traditional', 'roth'] as ('traditional' | 'roth')[],
      supportsAfterTax: true,
      ...(fromPlan && {
        contributionPercent: fromPlan.percent,
        contributionSources: fromPlan.sources,
        autoIncrease: autoInc.enabled,
        autoIncreaseAmount: autoInc.amount.preTax,
        autoIncreaseMax: autoInc.cap.preTax,
      }),
    }
  }, [store.draftData, enrolled, deferral, autoInc, frequency])

  const updateData = useCallback((updates: Partial<EnrollmentFormData>) => {
    const { mergeDraftSection, draftData } = useEnrollmentDraftStore.getState()

    if (updates.agreedToTerms !== undefined) {
      mergeDraftSection('review', { agreed: updates.agreedToTerms })
      return
    }

    if (updates.plan !== undefined) {
      const t = updates.plan
      mergeDraftSection('plan', {
        type: t ?? undefined,
        planId: t ?? undefined,
        planName:
          t === 'traditional' ? 'Traditional 401(k)' : t === 'roth' ? 'Roth 401(k)' : undefined,
      })
    }
    // Enrolled: a change made here is a change to the plan record too, so every screen shows it
    const elections = useElectionsStore.getState()
    if (useEnrollmentDraftStore.getState().enrollmentStatus === 'complete') {
      const salary = draftData.savings?.salary ?? draftData.personalization?.salary ?? 85000
      const periods = payPeriods(useProfileStore.getState().employment.payrollFrequency)
      if (updates.contributionPercent !== undefined || updates.contributionSources !== undefined) {
        const view = viewOfDeferral(elections.deferral, salary, periods)
        const total = updates.contributionPercent ?? view.percent
        const shares = updates.contributionSources ?? view.sources
        const part = (share: number) => round2((total * share) / 100)
        const next = { unit: 'percent' as const, preTax: part(shares.preTax), roth: part(shares.roth), afterTax: part(shares.afterTax), usePlanRate: false }
        const d = elections.deferral
        // Only a real change is saved, so the plan's history doesn't log one that changed nothing
        if (d.unit !== 'percent' || d.preTax !== next.preTax || d.roth !== next.roth || (d.afterTax ?? 0) !== next.afterTax) {
          elections.saveDeferral(next, elections.autoIncrease, { deferral: true })
        }
      }
      if (updates.autoIncrease !== undefined || updates.autoIncreaseAmount !== undefined || updates.autoIncreaseMax !== undefined) {
        const a = useElectionsStore.getState().autoIncrease
        const amount = updates.autoIncreaseAmount ?? a.amount.preTax
        const max = updates.autoIncreaseMax ?? a.cap.preTax
        const enabled = updates.autoIncrease ?? a.enabled
        const same = enabled === a.enabled && !a.sourceWise && a.amount.preTax === amount && a.amount.roth === amount && a.cap.preTax === max && a.cap.roth === max
        if (!same) {
          useElectionsStore.getState().saveDeferral(
            useElectionsStore.getState().deferral,
            { ...a, enabled, sourceWise: false, amount: { preTax: amount, roth: amount }, cap: { preTax: max, roth: max } },
            { auto: true },
          )
        }
      }
    }

    if (updates.contributionPercent !== undefined) {
      const current = draftData.contribution ?? {}
      mergeDraftSection('contribution', {
        ...current,
        percent: updates.contributionPercent,
        rate: updates.contributionPercent,
        type: 'percentage' as const,
      })
    }
    if (updates.contributionSources !== undefined) {
      const cs = updates.contributionSources
      mergeDraftSection('source', {
        preTax: cs.preTax,
        roth: cs.roth,
        afterTax: cs.afterTax,
      })
    }
    if (
      updates.autoIncrease !== undefined ||
      updates.autoIncreaseAmount !== undefined ||
      updates.autoIncreaseMax !== undefined
    ) {
      const current = draftData.autoIncrease ?? { enabled: false }
      mergeDraftSection('autoIncrease', {
        ...current,
        enabled: updates.autoIncrease ?? current.enabled,
        amount: updates.autoIncreaseAmount ?? current.amount ?? 1,
        max: updates.autoIncreaseMax ?? current.max ?? 15,
      })
    }
    if (updates.riskLevel !== undefined || updates.useRecommendedPortfolio !== undefined || updates.customAllocation !== undefined) {
      const current = draftData.investment ?? {}
      mergeDraftSection('investment', {
        ...current,
        riskLevel: updates.riskLevel ?? current.riskLevel ?? 'balanced',
        useRecommended: updates.useRecommendedPortfolio ?? current.useRecommended ?? true,
        customAllocation: updates.customAllocation === undefined ? current.customAllocation : (updates.customAllocation ?? undefined),
      })
    }
    if (updates.salary !== undefined) {
      mergeDraftSection('savings', { salary: updates.salary })
      mergeDraftSection('personalization', {
        ...(draftData.personalization ?? {}),
        salary: updates.salary,
      })
    }
  }, [])

  return {
    data,
    updateData,
    personalization,
    updatePersonalization: () => {
      /* personalization saved via modal → mergeDraftSection */
    },
    currentStep: store.currentStep,
    setCurrentStep: store.setCurrentStep,
    draftData: store.draftData,
    highestCompletedStep: store.highestCompletedStep,
    advanceStep: store.advanceStep,
    mergeDraftSection: store.mergeDraftSection,
    goToStep: store.goToStep,
    resetEnrollment: store.resetEnrollment,
    isEnrolled: enrollmentStatus === 'complete',
    isInProgress: enrollmentStatus === 'in_progress',
    canAccessStep: (step: number) => step <= store.highestCompletedStep + 1,
  }
}

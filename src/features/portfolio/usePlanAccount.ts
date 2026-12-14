import { useTranslation } from 'react-i18next'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useDemoStore } from '@/features/demo/demoStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { participantAccounts, type PlanAccount } from './portfolioData'

/**
 * The participant's accounts for a screen: the 401(k), the 457(b) once they enroll in it, and the totals every page
 * shows. Reads the same data as participantAccounts(), and re-renders when a demo participant, the 457(b), the
 * employer's name or the language changes.
 */
export function useAccounts() {
  useTranslation()
  useDemoStore((s) => s.personaId)
  useEnrollmentDraftStore((s) => s.draftData.secondPlan)
  useProfileStore((s) => s.employment.employer)
  return participantAccounts()
}

/** The participant's 401(k): the balance and vested amount the dashboard, My Plan and the plan's own page all show */
export function usePlanAccount(): PlanAccount {
  return useAccounts().main
}

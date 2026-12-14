import { useEnrollment } from '@/core/hooks/useEnrollmentBridge'
import { ASSUMED_INFLATION, projectBalance, retirementIncome, type ProjectionInput } from '@/features/enrollment/enrollmentMath'
import { getGrowthRate } from '@/lib/retirementCalculations'
import { ASSUMPTIONS } from './retirementModel'
import { useRetirementGoal } from './retirementStore'
import { goalExtras } from './readinessExtras'

/** What a scenario changes about the participant's own plan */
export type ProjectionChange = Partial<Pick<ProjectionInput, 'ratePercent' | 'growthRate' | 'startingBalance' | 'autoIncrease'>>

/**
 * The participant's retirement projection: the same inputs and math as the dashboard's readiness card (today's Total
 * Balance, what they save, their mix, auto-increase and the goal they set), so the readiness score, the balance at
 * retirement and the income are the same numbers on the dashboard, Manage Plan and the Investments page.
 */
export function useRetirementProjection() {
  const { data, personalization } = useEnrollment()
  const savedGoal = useRetirementGoal()
  const years = Math.max(0, personalization.retirementAge - personalization.currentAge)
  const growthRate = getGrowthRate(data.riskLevel)
  const base: ProjectionInput = {
    startingBalance: personalization.currentSavings,
    salary: data.salary,
    ratePercent: data.contributionPercent,
    sources: data.contributionSources,
    years,
    growthRate,
    autoIncrease: data.autoIncrease ? { amount: data.autoIncreaseAmount, max: data.autoIncreaseMax } : null,
  }
  const extras = { ...goalExtras(savedGoal, data.contributionSources, growthRate), retirementAge: personalization.retirementAge }

  /** Balance at retirement, the income it gives in today's dollars and the readiness score, for the plan or a change to it */
  const outcome = (change: ProjectionChange = {}) => {
    const balance = projectBalance({ ...base, ...change })
    const income = retirementIncome(balance, years, data.salary, extras)
    return { balance, income, score: Math.max(0, Math.min(100, Math.round(income.readinessPct))) }
  }

  /** The balance at each age from today to retirement */
  const path = (change: ProjectionChange = {}) =>
    Array.from({ length: years + 1 }, (_, y) => ({ age: personalization.currentAge + y, balance: projectBalance({ ...base, ...change, years: y }) }))

  const current = outcome()
  /** The balance at retirement that would give the income goal, alongside Social Security */
  const goalBalance = (Math.max(0, current.income.goal - current.income.socialSecurity) / ASSUMPTIONS.withdrawalRate) * Math.pow(1 + ASSUMED_INFLATION, years)

  return { data, personalization, years, base, extras, outcome, path, current, goalBalance }
}

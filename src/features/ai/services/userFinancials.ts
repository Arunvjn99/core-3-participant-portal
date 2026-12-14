import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useDemoStore } from '@/features/demo/demoStore'
import { personaById } from '@/features/demo/personas'
import { PLAN_CONFIG, matchBreakdown } from '@/features/enrollment/agent/planConfig'
import { recommendedFunds, type RiskKey } from '@/features/enrollment/investmentCatalog'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { PERIODS } from '@/features/plan/electionsData'
import { useProfileStore } from '@/features/profile/profileStore'
import { allPlanHoldings, participantAccounts } from '@/features/portfolio/portfolioData'
import { loanAvailability, withdrawalOptions } from '@/features/transactions/tx/txData'

/**
 * The participant's figures as the assistant quotes them. Read at call time from the same sources every page uses
 * (accounts and holdings from portfolioData, loans and withdrawals from txData, the deferral from the plan elections),
 * so the assistant never says a different number than the dashboard, My Plan or the Transaction Center.
 */
export type AllocationFund = {
  fund: string
  ticker: string
  percent: number
  value: number
  ytdReturn: number
}

export type UserFinancials = {
  /** Total Balance across every plan the participant holds (the 401(k) and an enrolled 457(b)) */
  totalBalance: number
  vestedBalance: number
  vestedPercent: number
  unvestedBalance: number
  /** Most that can be borrowed now from the 401(k), after outstanding loans */
  maxLoan: number
  /** Still owed on the participant's open plan loans */
  outstandingLoans: number
  /** False when the plan's loan limits leave nothing to borrow, or the most loans are already open */
  canBorrow: boolean
  /** Most that can be taken out now, across the withdrawal kinds the participant qualifies for */
  maxWithdrawal: number
  annualSalary: number
  /** What the participant saves, percent of pay (pre-tax, Roth and after-tax together) */
  currentContributionPercent: number
  /** Age the plan's withdrawal rules use */
  age: number
  allocation: AllocationFund[]
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** The participant's age, as the transaction pages use it (35 when unknown) */
export function participantAge(): number {
  return useEnrollmentDraftStore.getState().draftData?.personalization?.currentAge ?? 35
}

/** Annual salary, with the same fallback the rest of the app uses */
export function participantSalary(): number {
  const d = useEnrollmentDraftStore.getState().draftData
  return d?.savings?.salary ?? d?.personalization?.salary ?? 85_000
}

/** Percent of pay the participant saves now: their plan elections, or a demo participant's own rate */
function contributionPercent(salary: number): number {
  const { optedOut, deferral } = useElectionsStore.getState()
  if (optedOut) return 0
  const draft = useEnrollmentDraftStore.getState().draftData
  // A demo participant who has not enrolled saves nothing; one who has gets their rate written to the plan record,
  // so it is read below like anyone's, the same figure the dashboard and My Plan show
  const persona = personaById(useDemoStore.getState().personaId)
  if (persona && persona.rate === undefined) return 0
  const total = deferral.preTax + deferral.roth + (deferral.afterTax ?? 0)
  if (deferral.unit === 'percent') return round2(total)
  // Dollars per paycheck, turned into percent of pay the way the plan page does
  const periods = PERIODS[useProfileStore.getState().employment.payrollFrequency] ?? 12
  if (salary > 0) return round2((total * periods * 100) / salary)
  return draft?.contribution?.percent ?? draft?.contribution?.rate ?? 0
}

/** Whole percents that add up to exactly 100: each share rounded down, the leftover points to the largest remainders */
function wholePercents(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (total <= 0) return values.map(() => 0)
  const raw = values.map((v) => (v / total) * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem)
  for (const { i } of order) {
    if (left <= 0) break
    out[i] += 1
    left -= 1
  }
  return out
}

/** Holdings across every plan, by fund, as the Investments page shows them */
function currentAllocation(): AllocationFund[] {
  const holdings = allPlanHoldings(useElectionsStore.getState().investment)
  const percents = wholePercents(holdings.map((h) => h.value))
  return holdings.map((h, i) => ({ fund: h.fund.name, ticker: h.ticker, percent: percents[i], value: h.value, ytdReturn: h.fund.returns.ytd }))
}

export function getUserFinancials(): UserFinancials {
  const accounts = participantAccounts()
  const totalBalance = round2(accounts.balance)
  const vestedBalance = round2(accounts.vested)
  const unvestedBalance = round2(Math.max(0, totalBalance - vestedBalance))
  // Rounded down, so the assistant never says 100% before the participant is fully vested
  const vestedPercent = totalBalance > 0 ? Math.floor((vestedBalance / totalBalance) * 100) : 100
  const loans = loanAvailability()
  const age = participantAge()
  const maxWithdrawal = Math.max(0, ...withdrawalOptions(age).filter((o) => o.eligible).map((o) => o.max))
  const annualSalary = participantSalary()
  return {
    totalBalance,
    vestedBalance,
    vestedPercent,
    unvestedBalance,
    maxLoan: loans.canBorrow ? loans.available : 0,
    outstandingLoans: loans.outstanding,
    canBorrow: loans.canBorrow,
    maxWithdrawal,
    annualSalary,
    currentContributionPercent: contributionPercent(annualSalary),
    age,
    allocation: currentAllocation(),
  }
}

/**
 * What a year of saving at this rate adds up to: the participant's own deferrals plus the employer match, under the
 * plan's match formula and the IRS limits (the same math the dashboard and enrollment use). Whole dollars.
 */
export function estimatedAnnualSavings(ratePercent: number, salary: number = participantSalary(), age: number = participantAge()): number {
  const m = matchBreakdown({ salary, deferralPercent: ratePercent, age })
  return Math.round(m.deferrals + m.match)
}

/** Where the enrollment walkthrough starts the rate: what an enrolled participant saves now, or enough for the full match */
export function startingContributionPercent(): number {
  const enrolled = useEnrollmentDraftStore.getState().enrollmentStatus === 'complete'
  const current = enrolled ? getUserFinancials().currentContributionPercent : 0
  const { min, max } = PLAN_CONFIG.contribution
  return current > 0 ? Math.min(max, Math.max(min, Math.round(current))) : PLAN_CONFIG.match.capPercent
}

// Rebalance target presets
export type TargetPreset = {
  id: string
  label: string
  description: string
  riskLevel: 'conservative' | 'moderate' | 'aggressive'
  funds: { fund: string; ticker: string; percent: number }[]
}

/** A preset's target mix: the plan's recommended funds for that risk level, the same models enrollment offers */
const presetFunds = (risk: RiskKey) => recommendedFunds(risk).map((f) => ({ fund: f.name, ticker: f.ticker, percent: f.allocation }))

export const REBALANCE_PRESETS: TargetPreset[] = [
  {
    id: 'conservative',
    label: 'Conservative',
    description: 'Capital preservation, lower volatility',
    riskLevel: 'conservative',
    funds: presetFunds('conservative'),
  },
  {
    id: 'moderate',
    label: 'Moderate',
    description: 'Balanced growth and stability',
    riskLevel: 'moderate',
    funds: presetFunds('balanced'),
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    description: 'Maximum long-term growth',
    riskLevel: 'aggressive',
    funds: presetFunds('aggressive'),
  },
]

// Enrollment plan definitions
export type EnrollmentPlan = {
  id: string
  label: string
  subtitle: string
  tags: string[]
  features: string[]
  badge?: string
  estimatedAnnualSavings: number
}

export const ENROLLMENT_PLANS: EnrollmentPlan[] = [
  {
    id: 'core_401k',
    label: 'CORE 401(k) Plan',
    subtitle: 'Pre-tax • Roth • After-tax',
    tags: ['Pre-tax', 'Roth', 'After-tax'],
    features: [`Employer match up to ${PLAN_CONFIG.match.capPercent}%`, 'Higher contribution limits', 'More investment choices'],
    badge: 'Most Popular',
    estimatedAnnualSavings: 7_246,
  },
  {
    id: 'safe_harbor',
    label: 'CORE Safe Harbor 401(k)',
    subtitle: 'Pre-tax • Roth',
    tags: ['Pre-tax', 'Roth'],
    features: ['Guaranteed employer match', 'Immediate vesting', 'Great for max savings'],
    estimatedAnnualSavings: 6_512,
  },
  {
    id: 'basic_401k',
    label: 'CORE Basic 401(k)',
    subtitle: 'Pre-tax only',
    tags: ['Pre-tax'],
    features: ['Easy to manage', 'Lower fees', 'Good for getting started'],
    estimatedAnnualSavings: 5_310,
  },
]

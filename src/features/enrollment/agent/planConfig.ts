import { catchUpForAge, limitsForYear, limitsYear, type IrsLimits } from '@/features/contributions/irsLimits'

/**
 * The plan the one-click enrolment agent enrols participants into: the single source of truth for its rules.
 *
 * SAMPLE DATA. No plan-rules API is connected yet, so these values are illustrative and labelled as such in the UI.
 * When the recordkeeper API is available, return this shape from `getPlanRules()` in `enrollmentService.ts`
 * and nothing else needs to change.
 */
export interface PlanConfig {
  /** Shown next to plan facts so participants know the data is illustrative */
  isSample: boolean
  plan: {
    /** Route id used by the plan pages */
    id: 'trad-401k'
    /** Plan identifier shown to participants */
    planId: string
    nameKey: string
  }
  eligibility: { minAge: number }
  /**
   * Employer match: `ratePercent` of what you save, on contributions up to `capPercent` of pay. With `trueUp` the plan
   * checks the year again at the end and pays any match missed when savings stopped early at the IRS limit.
   */
  match: { ratePercent: number; capPercent: number; trueUp: boolean }
  contribution: { min: number; max: number }
  /** What each source can be set to, as a percent of pay (the total still has to stay within `contribution`) */
  sources: Record<'preTax' | 'roth' | 'afterTax', { min: number; max: number }>
  autoIncrease: { amount: readonly [number, number]; cap: readonly [number, number]; default: { enabled: boolean; amount: number; max: number } }
  /** Employer match vesting, years of service to 100% (0 = immediate) */
  vestingYears: number
  /** Ordered disclosures the participant reviews before consenting */
  disclosures: readonly DisclosureId[]
}

export type DisclosureId = 'plan_terms' | 'fees' | 'investment_risk' | 'default_investment' | 'auto_increase' | 'not_advice'

export const PLAN_CONFIG: PlanConfig = {
  isSample: true,
  // The same plan My Plan, Manage Plan and Account Summary show; nameKey is its type, under the plan's name
  plan: { id: 'trad-401k', planId: '124542', nameKey: 'plan2.main_type' },
  eligibility: { minAge: 21 },
  match: { ratePercent: 100, capPercent: 6, trueUp: true },
  contribution: { min: 1, max: 25 },
  sources: { preTax: { min: 0, max: 25 }, roth: { min: 0, max: 25 }, afterTax: { min: 0, max: 10 } },
  autoIncrease: { amount: [1, 3], cap: [10, 15], default: { enabled: true, amount: 1, max: 10 } },
  vestingYears: 0,
  disclosures: ['plan_terms', 'fees', 'investment_risk', 'default_investment', 'auto_increase', 'not_advice'],
}

/** Ranges for the one-click controls, from the plan configuration. */
export const PLAN_LIMITS = {
  rate: [PLAN_CONFIG.contribution.min, PLAN_CONFIG.contribution.max],
  autoAmount: PLAN_CONFIG.autoIncrease.amount,
  autoCap: PLAN_CONFIG.autoIncrease.cap,
} as const

export interface MatchInput {
  salary: number
  /** Pre-tax plus Roth, percent of pay: the elective deferrals the match is based on */
  deferralPercent: number
  /** After-tax (non-Roth) savings, percent of pay: never matched, but they count toward the yearly total limit */
  afterTaxPercent?: number
  /** From 50 the IRS allows catch-up savings on top of the usual limit */
  age?: number
  /** Paychecks a year */
  periods?: number
  /** Calendar year, for the IRS limits; this year when left out */
  year?: number
}

export interface MatchBreakdown {
  /** The year the IRS limits come from */
  year: number
  limits: IrsLimits
  /** Pay the plan counts: salary up to the IRS compensation limit, 401(a)(17) */
  eligiblePay: number
  payCapped: boolean
  /** Catch-up allowed at this age (0 before 50) and the most the participant can defer in the year, 402(g) plus catch-up */
  catchUp: number
  deferralLimit: number
  /** Pre-tax and Roth savings for the year once the deferral limit applies */
  deferrals: number
  deferralCapped: boolean
  /** After-tax savings for the year once the total limit applies */
  afterTax: number
  afterTaxCapped: boolean
  /** The savings the formula matches, and that as a percent of the pay counted */
  matched: number
  matchedPercent: number
  /** Employer match for the year, and the most the plan pays at this pay; whole dollars */
  match: number
  fullMatch: number
}

/**
 * The employer match for a year under the plan's formula and the US rules for 401(k) plans:
 * - pay counts only up to the IRS compensation limit, 401(a)(17), for savings and the match alike;
 * - only elective deferrals (pre-tax and Roth) are matched; after-tax savings are not;
 * - deferrals stop at the IRS limit, 402(g), plus the catch-up from age 50 (more at 60 to 63), and the match on them
 *   stops too. Catch-up savings are elective deferrals, so they are matched like any other;
 * - the match is paid each paycheck. Without a true-up, a paycheck with no savings left under the limit gets no match;
 *   with one, the year is checked again at the end and the full formula is paid;
 * - savings (catch-up aside) plus the match stay within the yearly total, 415(c); after-tax savings stop first.
 */
export function matchBreakdown(input: MatchInput, config: PlanConfig = PLAN_CONFIG): MatchBreakdown {
  const year = limitsYear(input.year ?? new Date().getFullYear())
  const limits = limitsForYear(year)
  const salary = Math.max(0, input.salary)
  const periods = Math.max(1, Math.round(input.periods ?? 12))
  const deferralPct = Math.max(0, input.deferralPercent) / 100
  const afterTaxPct = Math.max(0, input.afterTaxPercent ?? 0) / 100
  const rate = config.match.ratePercent / 100
  const cap = config.match.capPercent / 100
  const catchUp = input.age === undefined ? 0 : catchUpForAge(input.age, limits)
  const deferralLimit = limits.deferral + catchUp
  const eligiblePay = Math.min(salary, limits.compensation)

  // Paycheck by paycheck: pay counts until the year's compensation limit, savings until the deferral limit
  let payIn = 0
  let deferrals = 0
  let matchedByPaycheck = 0
  for (let i = 0; i < periods; i++) {
    const pay = Math.min(salary / periods, limits.compensation - payIn)
    payIn += pay
    const saved = Math.min(pay * deferralPct, deferralLimit - deferrals)
    deferrals += saved
    matchedByPaycheck += Math.min(saved, pay * cap)
  }
  const matched = config.match.trueUp ? Math.min(deferrals, eligiblePay * cap) : matchedByPaycheck

  // 415(c): savings other than catch-up, plus the match, plus after-tax savings stay within the yearly total
  const room = (deferred: number) => Math.max(0, limits.annualAdditions - Math.min(deferred, limits.deferral))
  const match = Math.min(matched * rate, room(deferrals))
  const afterTaxElected = eligiblePay * afterTaxPct
  const afterTax = Math.min(afterTaxElected, Math.max(0, room(deferrals) - match))
  const savedForFull = Math.min(eligiblePay * cap, deferralLimit)
  const fullMatch = Math.min(savedForFull * rate, room(savedForFull))

  return {
    year,
    limits,
    eligiblePay,
    payCapped: salary > limits.compensation,
    catchUp,
    deferralLimit,
    deferrals,
    deferralCapped: eligiblePay * deferralPct > deferralLimit + 0.005,
    afterTax,
    afterTaxCapped: afterTaxElected > afterTax + 0.005,
    matched,
    matchedPercent: eligiblePay > 0 ? Math.round((matched / eligiblePay) * 10_000) / 100 : 0,
    match: Math.round(match),
    fullMatch: Math.round(Math.max(fullMatch, match)),
  }
}

/** Yearly employer match for a pre-tax plus Roth rate, under the plan's formula and the IRS limits (see matchBreakdown). */
export function employerMatch(salary: number, ratePercent: number, config: PlanConfig = PLAN_CONFIG, age?: number): number {
  return matchBreakdown({ salary, deferralPercent: ratePercent, age }, config).match
}

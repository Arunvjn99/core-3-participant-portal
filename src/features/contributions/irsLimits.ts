/**
 * IRS plan-year limits for 401(k) plans. Verify against the plan's recordkeeper before publishing a new year.
 * This file imports nothing, so plan rules and contribution limits can both use it without an import cycle.
 */
export interface IrsLimits {
  /** 402(g) elective deferral limit: pre-tax plus Roth savings */
  deferral: number
  /** Catch-up for age 50+ */
  catchUp: number
  /** SECURE 2.0 catch-up for ages 60–63 (replaces the regular catch-up) */
  superCatchUp: number
  /** 415(c) combined employee + employer limit (excludes catch-up) */
  annualAdditions: number
  /** 401(a)(17) the most pay a plan can count for contributions and the match */
  compensation: number
}

export const IRS_LIMITS: Record<number, IrsLimits> = {
  2025: { deferral: 23_500, catchUp: 7_500, superCatchUp: 11_250, annualAdditions: 70_000, compensation: 350_000 },
  2026: { deferral: 24_500, catchUp: 8_000, superCatchUp: 11_250, annualAdditions: 72_000, compensation: 360_000 },
}

/** The year whose limits apply: the latest published year at or before `year` (the earliest one before that) */
export function limitsYear(year: number): number {
  const years = Object.keys(IRS_LIMITS).map(Number).sort((a, b) => a - b)
  const usable = years.filter((y) => y <= year)
  return usable.length ? usable[usable.length - 1] : years[0]
}

export function limitsForYear(year: number): IrsLimits {
  return IRS_LIMITS[limitsYear(year)]
}

export function catchUpForAge(age: number, limits: IrsLimits): number {
  if (age >= 60 && age <= 63) return limits.superCatchUp
  if (age >= 50) return limits.catchUp
  return 0
}

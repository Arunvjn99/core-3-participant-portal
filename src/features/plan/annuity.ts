import { ANNUITY_PORTAL_URL } from '@/lib/constants'

/**
 * The plan's annuity offer, as the plan would report it. FICTIONAL prototype data: a real plan feed replaces it.
 *
 * - `offered`: true only when the plan confirms it offers an annuity; false (not offered) and null (not known) hide
 *   every annuity link, so nothing points to a product the plan may not have.
 * - `options`: only the options this plan offers, in the plan's own order (never ranked or recommended).
 * - `eligibility`: confirmed eligible, not yet eligible (with the plan's reason when it gives one), or unverified.
 * - `quoteUrl`: where a quote comes from, the plan's approved annuity provider portal (Retirement Edge). Null when
 *   there is none, which hides Get a Quote rather than leaving a dead button.
 */

export type AnnuityOptionId = 'single_life' | 'joint_survivor'

export type AnnuityEligibility =
  | { status: 'eligible' }
  /** `reasonKey`: the plan's reason, as a key under `annuity.reason`; omitted when the plan gives none */
  | { status: 'not_yet'; reasonKey?: string }
  | { status: 'unverified' }

export interface PlanAnnuity {
  offered: boolean | null
  options: AnnuityOptionId[]
  eligibility: AnnuityEligibility
  quoteUrl: string | null
}

export const PLAN_ANNUITY: PlanAnnuity = {
  offered: true,
  options: ['single_life', 'joint_survivor'],
  eligibility: { status: 'eligible' },
  quoteUrl: ANNUITY_PORTAL_URL,
}

/** The Annuity Options page */
export const ANNUITY_PAGE = '/annuity-options'

/** Where the Readiness card's link goes, or null when the link should not show */
export function annuityOptionsUrl(): string | null {
  return PLAN_ANNUITY.offered === true ? ANNUITY_PAGE : null
}

/**
 * The plan's offer for the page, with the prototype's demo overrides read from the address so each state can be
 * shown: `?eligibility=eligible|not_yet|unverified` and `?options=one` (the plan offers a single option).
 */
export function planAnnuity(params: URLSearchParams): PlanAnnuity {
  const plan = { ...PLAN_ANNUITY }
  const e = params.get('eligibility')
  if (e === 'eligible') plan.eligibility = { status: 'eligible' }
  if (e === 'not_yet') plan.eligibility = { status: 'not_yet', reasonKey: 'age_or_separation' }
  if (e === 'unverified') plan.eligibility = { status: 'unverified' }
  if (params.get('options') === 'one') plan.options = plan.options.slice(0, 1)
  return plan
}

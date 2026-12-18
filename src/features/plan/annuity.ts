import { ANNUITY_PORTAL_URL } from '@/lib/constants'

/**
 * Whether the participant's plan offers an annuity, and where its annuity options live. `offered` is true only when
 * the plan confirms it; false (not offered) and null (not known) both hide every annuity link, so nothing points to a
 * product the plan may not have. The sample plan offers annuities through Retirement Edge, the approved provider
 * portal; `url` is null when no destination is set, which hides the link too rather than leaving a dead one.
 */
export const PLAN_ANNUITY: { offered: boolean | null; url: string | null } = { offered: true, url: ANNUITY_PORTAL_URL }

/** The annuity options destination, or null when the link should not show */
export function annuityOptionsUrl(): string | null {
  return PLAN_ANNUITY.offered === true && PLAN_ANNUITY.url ? PLAN_ANNUITY.url : null
}

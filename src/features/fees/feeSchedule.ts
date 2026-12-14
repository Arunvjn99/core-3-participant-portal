import { PLAN_FUNDS, type PlanFund } from '@/features/plan/planFunds'

/**
 * The plan's fee schedule. The balance and the funds the fee report prices come from the participant's own accounts
 * (portfolioData), so they match the dashboard, Investments and Account Summary; only the plan level fees live here.
 * Placeholder data: service fees mirror the loan and withdrawal flows. Replace with plan data.
 */
export const ADMIN_FEES = {
  /** Plan administration, charged as % of assets */
  assetBasedPct: 0.07,
  /** Recordkeeping, flat per year */
  recordkeepingFlat: 36,
}

/** One-time fees charged when a request is processed (matches the loan and withdrawal flows). */
export const SERVICE_FEES: Record<string, number> = {
  loan: 100,
  withdrawal: 25,
}

const usableRatio = (pct: number) => Number.isFinite(pct) && pct >= 0

const lineupRatios = PLAN_FUNDS.map((f) => f.expenseRatioPct).filter(usableRatio)

/**
 * Fallback for a fund with no usable expense ratio: the average of the plan's core lineup (from the fund catalogue),
 * so such a fund is never shown as free and no fund is made up to stand in for it.
 */
export const LINEUP_AVERAGE_EXPENSE_RATIO_PCT = lineupRatios.length ? lineupRatios.reduce((s, r) => s + r, 0) / lineupRatios.length : 0

/** A held fund's expense ratio, % per year: its own (catalogue or brokerage lineup), else the lineup average */
export function fundExpenseRatioPct(fund: PlanFund): number {
  return usableRatio(fund.expenseRatioPct) ? fund.expenseRatioPct : LINEUP_AVERAGE_EXPENSE_RATIO_PCT
}

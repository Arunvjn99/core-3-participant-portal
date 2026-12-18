import i18n from '@/core/i18n'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useDemoStore } from '@/features/demo/demoStore'
import { personaById } from '@/features/demo/personas'
import { useProfileStore } from '@/features/profile/profileStore'
import { fundByTicker, type PlanFund, type Returns } from '@/features/plan/planFunds'
import { FUND_MARKET } from '@/features/plan/marketData'
import type { Allocation, InvestmentElection, SourceKey } from '@/features/plan/electionsData'

/**
 * Account balances and holdings. SAMPLE DATA: balances, source mix and NAVs are illustrative; holdings are
 * derived from the participant's real investment election so the views stay consistent with what they chose.
 *
 * Every screen gets the participant's accounts from here (planAccount, secondPlanAccount, participantAccounts), so the
 * balance is the same number on the dashboard, My Plan, Investments, Account Summary, Transactions, fees and the
 * assistant. A demo participant with their own balances, and a 457(b) they enrolled in, flow through to all of them.
 */
export interface PlanAccount {
  id: '401k' | '457b'
  name: string
  planId: string
  type: string
  status: 'participating'
  balance: number
  vested: number
}

/** The sample participant's 401(k), before a demo participant's own balances replace it */
const SAMPLE_401K = { planId: '124542', balance: 274_200.82, vested: 249_800 }
/** The 457(b) plan's identifier, as enrollment and My Plan show it */
export const SECOND_PLAN_ID = 'PLAN-457B-001'

const employer = () => useProfileStore.getState().employment.employer

/** The participant's 401(k): the sample account, or a demo participant's own balances */
export function planAccount(): PlanAccount {
  const persona = personaById(useDemoStore.getState().personaId)
  const own = persona?.balance !== undefined
  return {
    id: '401k',
    name: i18n.t('enrollment.rw.plan_name', { employer: employer() }),
    planId: SAMPLE_401K.planId,
    type: i18n.t('plan2.main_type'),
    status: 'participating',
    balance: own ? (persona.balance as number) : SAMPLE_401K.balance,
    vested: own ? (persona.vested ?? (persona.balance as number)) : SAMPLE_401K.vested,
  }
}

/** True for the sample participant; a demo participant with their own balances has none of the sample's loans */
export const isSampleAccount = () => personaById(useDemoStore.getState().personaId)?.balance === undefined

/** The 457(b), once the participant is enrolled in it; their own money, so fully vested */
export function secondPlanAccount(): PlanAccount | null {
  const sp = useEnrollmentDraftStore.getState().draftData.secondPlan
  if (!sp?.offered || !sp.enrolled) return null
  const balance = sp.balance ?? 0
  return { id: '457b', name: i18n.t('plan2.name', { employer: employer() }), planId: SECOND_PLAN_ID, type: i18n.t('plan2.type'), status: 'participating', balance, vested: balance }
}

/** Every plan account the participant holds, and their totals: the Total Balance every page shows */
export function participantAccounts() {
  const main = planAccount()
  const second = secondPlanAccount()
  const plans = second ? [main, second] : [main]
  return {
    plans,
    main,
    second,
    balance: plans.reduce((sum, p) => sum + p.balance, 0),
    vested: plans.reduce((sum, p) => sum + p.vested, 0),
  }
}

export type SourceId = 'preTax' | 'roth' | 'match' | 'afterTax' | 'profitSharing' | 'rollover' | 'qnec' | 'safeHarbor' | 'discretionary' | 'catchUp' | 'rolloverRoth'

/** Share of the 401(k) balance held in each money source (sums to 100). */
export const SOURCE_MIX: { id: SourceId; pct: number }[] = [
  { id: 'preTax', pct: 36.71 },
  { id: 'roth', pct: 12.62 },
  { id: 'match', pct: 20.65 },
  { id: 'afterTax', pct: 5.16 },
  { id: 'profitSharing', pct: 5.74 },
  { id: 'rollover', pct: 8.03 },
  { id: 'qnec', pct: 2.07 },
  { id: 'safeHarbor', pct: 3.67 },
  { id: 'discretionary', pct: 2.41 },
  { id: 'catchUp', pct: 2.07 },
  { id: 'rolloverRoth', pct: 0.87 },
]

/** Each fund's unit value at the market data's close */
export const NAV: Record<string, number> = Object.fromEntries(Object.entries(FUND_MARKET).map(([ticker, m]) => [ticker, m.nav]))

export interface Holding {
  ticker: string
  fund: PlanFund
  nav: number
  units: number
  value: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** The allocation that applies to a given money source under the participant's election. */
export function allocationForSource(e: InvestmentElection, source: SourceId): Allocation {
  if (e.applyAllSources) return e.allocations.all
  if (source === 'preTax') return e.allocations.preTax
  // After-tax savings in their own mix, as enrollment set them
  if (source === 'afterTax' && e.allocations.afterTax) return e.allocations.afterTax
  if (source === 'roth') return e.allocations.roth
  return e.allocations.all
}

/**
 * Markets have moved since the money was invested: stocks are up and bonds and the real estate fund down, so holdings sit a few
 * points off the election (what a rebalance puts back). Applied here so every page shows the same fund values.
 */
const MARKET_MOVE: Partial<Record<PlanFund['assetClass'], number>> = {
  'U.S. Equity': 1.14,
  'International Equity': 1.1,
  'Taxable Bond': 0.92,
  'Sector Equity': 0.9,
}

export function holdingsFor(balance: number, allocation: Allocation): Holding[] {
  const entries = Object.entries(allocation).filter(([tk, pct]) => pct > 0 && fundByTicker(tk))
  const weights = entries.map(([tk, pct]) => pct * (MARKET_MOVE[(fundByTicker(tk) as PlanFund).assetClass] ?? 1))
  const weightSum = weights.reduce((a, b) => a + b, 0)
  const allocated = entries.reduce((a, [, pct]) => a + pct, 0)
  // Same dollars as the election puts in, spread by how each fund has moved since
  const values = weights.map((w) => (weightSum > 0 ? round2((balance * (allocated / 100) * w) / weightSum) : 0))
  // Put any rounding difference on the largest position so the holdings always add up to the balance.
  const diff = round2(balance - values.reduce((a, b) => a + b, 0))
  if (entries.length && diff !== 0) values[values.indexOf(Math.max(...values))] = round2(values[values.indexOf(Math.max(...values))] + diff)
  return entries.map(([ticker], i) => {
    const fund = fundByTicker(ticker) as PlanFund
    const nav = NAV[ticker] ?? 1
    return { ticker, fund, nav, units: Math.round((values[i] / nav) * 1000) / 1000, value: values[i] }
  })
}

/** Balance of each money source; rounding differences are absorbed by the largest source so they add up to the plan balance. */
export function sourceBalances(planBalance = planAccount().balance): Record<SourceId, number> {
  const out = Object.fromEntries(SOURCE_MIX.map((s) => [s.id, round2((planBalance * s.pct) / 100)])) as Record<SourceId, number>
  const diff = round2(planBalance - Object.values(out).reduce((a, b) => a + b, 0))
  if (diff !== 0) out.preTax = round2(out.preTax + diff)
  return out
}

/** The 401(k)'s mix under the election, before markets moved: % of the balance by fund, across sources */
export function electedMix(e: InvestmentElection): Record<string, number> {
  const balances = sourceBalances()
  const dollars: Record<string, number> = {}
  let total = 0
  for (const s of SOURCE_MIX) {
    total += balances[s.id]
    for (const [tk, pct] of Object.entries(allocationForSource(e, s.id))) {
      if (pct > 0 && fundByTicker(tk)) dollars[tk] = (dollars[tk] ?? 0) + (balances[s.id] * pct) / 100
    }
  }
  return Object.fromEntries(Object.entries(dollars).map(([tk, v]) => [tk, total > 0 ? (v / total) * 100 : 0]))
}

/** Combined holdings of the 401(k) across sources, grouped by fund. */
export function allHoldings(e: InvestmentElection): Holding[] {
  const byTicker = new Map<string, Holding>()
  const balances = sourceBalances()
  for (const s of SOURCE_MIX) {
    for (const h of holdingsFor(balances[s.id], allocationForSource(e, s.id))) {
      const cur = byTicker.get(h.ticker)
      if (cur) {
        cur.value = round2(cur.value + h.value)
        cur.units = Math.round((cur.units + h.units) * 1000) / 1000
      } else byTicker.set(h.ticker, { ...h })
    }
  }
  return [...byTicker.values()].sort((a, b) => b.value - a.value)
}

/** One plan's holdings: the 401(k) across its money sources, or the 457(b) in the participant's all-sources mix */
export function planHoldings(e: InvestmentElection, plan: PlanAccount): Holding[] {
  return plan.id === '401k' ? allHoldings(e) : holdingsFor(plan.balance, e.allocations.all).sort((a, b) => b.value - a.value)
}

/** Holdings across every plan the participant holds, grouped by fund: they add up to the Total Balance */
export function allPlanHoldings(e: InvestmentElection): Holding[] {
  const byTicker = new Map<string, Holding>()
  for (const plan of participantAccounts().plans) {
    for (const h of planHoldings(e, plan)) {
      const cur = byTicker.get(h.ticker)
      if (cur) {
        cur.value = round2(cur.value + h.value)
        cur.units = Math.round((cur.units + h.units) * 1000) / 1000
      } else byTicker.set(h.ticker, { ...h })
    }
  }
  return [...byTicker.values()].sort((a, b) => b.value - a.value)
}

export function byAssetClass(holdings: Holding[]): { assetClass: string; value: number; holdings: Holding[] }[] {
  const map = new Map<string, Holding[]>()
  for (const h of holdings) map.set(h.fund.assetClass, [...(map.get(h.fund.assetClass) ?? []), h])
  return [...map.entries()].map(([assetClass, hs]) => ({ assetClass, holdings: hs, value: round2(hs.reduce((s, h) => s + h.value, 0)) })).sort((a, b) => b.value - a.value)
}

/** Invested (cost) basis is placeholder: current value divided by a fund-specific growth factor. */
export function investedBalance(h: Holding): number {
  return round2(h.value / (1 + h.fund.returns.y1 / 100 / 1.5))
}

export type Period = '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y'
export const PERIODS: Period[] = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y', '10Y']

/** A fund's real trailing return for a period, from the market data */
export function periodReturn(f: PlanFund, p: Period): number {
  return periodReturnOf(f.returns, p)
}

/** The same period return for any set of returns, such as a benchmark's */
export function periodReturnOf(r: Returns, p: Period): number {
  switch (p) {
    case '1M': return r.m1
    case '3M': return r.m3
    case '6M': return r.m6
    case 'YTD': return r.ytd
    case '1Y': return r.y1
    case '3Y': return r.y3
    case '5Y': return r.y5
    case '10Y': return r.y10
  }
}

/** Periods whose returns are yearly averages, and how many years they cover */
const PERIOD_YEARS: Partial<Record<Period, number>> = { '3Y': 3, '5Y': 5, '10Y': 10 }

/**
 * Return for a set of holdings over a period: what the mix grew by, holding each fund from the start of the period in
 * the proportions it is held now. For three years and longer, the yearly average of that growth, so it matches the
 * five-year line of the Portfolio Performance chart.
 */
export function weightedReturn(hs: Holding[], p: Period): number {
  const total = hs.reduce((s, h) => s + h.value, 0)
  if (total <= 0) return 0
  const years = PERIOD_YEARS[p]
  if (!years) return hs.reduce((s, h) => s + (h.value / total) * periodReturn(h.fund, p), 0)
  const growth = hs.reduce((s, h) => s + (h.value / total) * (1 + periodReturn(h.fund, p) / 100) ** years, 0)
  return (growth ** (1 / years) - 1) * 100
}

/** How much a plan's investments moved over the past month, in %: the same 1M figure the Investments page shows */
export function monthChange(e: InvestmentElection, plan: PlanAccount): number {
  return weightedReturn(planHoldings(e, plan), '1M')
}

/** A change in %, signed and with one decimal, as the participant's language writes it: +1.1% or +1,1 % */
export const signedPct = (pct: number) =>
  new Intl.NumberFormat(i18n.language, { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(pct / 100)

export interface SdbAccount {
  number: string
  type: 'traditional' | 'roth'
  updatedOn: string
  updatedThrough: string
}
export const SDB_ACCOUNTS: SdbAccount[] = [
  { number: '1000000001', type: 'traditional', updatedOn: '2025-11-21', updatedThrough: 'file' },
  { number: '1000000002', type: 'roth', updatedOn: '2026-02-15', updatedThrough: 'api' },
]

export type { SourceKey }

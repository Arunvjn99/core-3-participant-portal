import type { Allocation, InvestmentElection } from '@/features/plan/electionsData'
import type { PlanFund } from '@/features/plan/planFunds'
import { allHoldings, electedMix } from '@/features/portfolio/portfolioData'

const round2 = (n: number) => Math.round(n * 100) / 100
const sum = (ns: number[]) => ns.reduce((s, n) => s + n, 0)
const largest = (ns: number[]) => ns.indexOf(Math.max(...ns))

export interface MixRow {
  ticker: string
  fund: PlanFund
  /** Dollars in the fund today */
  value: number
  /** Share of the balance today */
  currentPct: number
}

export interface Mix {
  rows: MixRow[]
  /** The 401(k) balance; trades never change it */
  total: number
  /** The participant's election as whole percents adding up to 100 */
  election: Allocation
}

/** Whole percents that add up to 100, by largest remainder */
function wholePercents(entries: [string, number][], total: number): Allocation {
  if (!entries.length || total <= 0) return {}
  const raw = entries.map(([, v]) => Math.round(((v / total) * 100) * 1e6) / 1e6)
  const out = raw.map(Math.floor)
  const order = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem)
  const short = 100 - sum(out)
  for (let k = 0; k < short; k++) out[order[k % order.length].i] += 1
  return Object.fromEntries(entries.map(([tk], i) => [tk, out[i]]))
}

/** The funds held today (markets have moved them off the election, see portfolioData) and the election they started from */
export function currentMix(investment: InvestmentElection): Mix {
  const holdings = allHoldings(investment)
  const total = round2(sum(holdings.map((h) => h.value)))
  const election = wholePercents(Object.entries(electedMix(investment)), 100)
  const rows = holdings.map((h) => ({ ticker: h.ticker, fund: h.fund, value: h.value, currentPct: total > 0 ? (h.value / total) * 100 : 0 }))
  return { rows, total, election }
}

export interface Trade {
  ticker: string
  fund: PlanFund
  /** Whole dollars */
  amount: number
  fromPct: number
  toPct: number
}

export interface TradePlan {
  sells: Trade[]
  buys: Trade[]
  /** Dollars sold, which equals dollars bought */
  moved: number
}

/** The sells and buys that take today's mix to `targets`, in whole dollars that net to zero */
export function tradesFor(mix: Mix, targets: Allocation): TradePlan {
  const sells: Trade[] = []
  const buys: Trade[] = []
  for (const r of mix.rows) {
    const toPct = targets[r.ticker] ?? 0
    const delta = Math.round((mix.total * toPct) / 100 - r.value)
    const trade = { ticker: r.ticker, fund: r.fund, amount: Math.abs(delta), fromPct: r.currentPct, toPct }
    if (delta <= -1) sells.push(trade)
    else if (delta >= 1) buys.push(trade)
  }
  if (!sells.length || !buys.length) return { sells: [], buys: [], moved: 0 }
  const sold = sum(sells.map((s) => s.amount))
  // Whole-dollar rounding can leave the two sides a dollar apart: settle it on the largest buy
  const big = buys[largest(buys.map((b) => b.amount))]
  big.amount += sold - sum(buys.map((b) => b.amount))
  const bySize = (a: Trade, b: Trade) => b.amount - a.amount
  return { sells: sells.sort(bySize), buys: buys.filter((b) => b.amount > 0).sort(bySize), moved: sold }
}

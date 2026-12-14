import { MARKET_AS_OF, PRICE_DATES, PRICE_SERIES } from '@/features/plan/marketData'
import { SP500 } from '@/features/plan/planFunds'
import { periodReturnOf, weightedReturn, type Holding, type Period } from '@/features/portfolio/portfolioData'

/**
 * The Portfolio Performance chart's two lines, from real closing prices with dividends reinvested: the participant's
 * funds, held from the start of each range in the proportions they hold them now, against the S&P 500. Every range ends
 * at the market data's close, and starts where the funds' trailing returns start, so the change over each range is the
 * figure the rest of the app shows for that period: the fund tables, Asset Class Performance's Total bar, the YTD
 * figure under the Total Balance and the plan's past month change.
 */

export type PerfRange = '1M' | '3M' | 'YTD' | '1Y' | '5Y'
export const PERF_RANGES: PerfRange[] = ['1M', '3M', 'YTD', '1Y', '5Y']

export type PerfRow = { date: string; portfolio: number; benchmark: number }

const round1 = (n: number) => Math.round(n * 10) / 10
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The same day some months back, or that month's last day when it is shorter */
function monthsBack(d: Date, months: number) {
  const last = new Date(d.getFullYear(), d.getMonth() - months + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() - months, Math.min(d.getDate(), last))
}

/** The close a range is measured from: the last trading day on or before the same date back, or last year's final close */
function startIndex(range: PerfRange): number {
  const end = new Date(`${MARKET_AS_OF}T12:00:00`)
  const months = { '1M': 1, '3M': 3, '1Y': 12, '5Y': 60 }
  const target = range === 'YTD' ? `${end.getFullYear() - 1}-12-31` : isoOf(monthsBack(end, months[range]))
  let i = 0
  while (i + 1 < PRICE_DATES.length && PRICE_DATES[i + 1] <= target) i++
  return i
}

/** Monday-based week number, to find each week's last trading day */
const weekOf = (iso: string) => Math.floor((Date.parse(iso) / 86_400_000 + 3) / 7)

/** Change over a range, in %, from a set of period returns; five years compounds the yearly 5Y figure */
function rangeChange(ret: (p: Period) => number, range: PerfRange): number {
  return range === '5Y' ? ((1 + ret('5Y') / 100) ** 5 - 1) * 100 : ret(range)
}

/** The chart's rows for every range: the participant's holdings against the S&P 500, as % change from each range's start */
export function performanceSeries(holdings: Holding[]): Record<PerfRange, PerfRow[]> {
  // Funds with a price history, and their share of the portfolio
  const priced = holdings.filter((h) => PRICE_SERIES[h.ticker] && h.value > 0)
  const total = priced.reduce((sum, h) => sum + h.value, 0)
  const sp = PRICE_SERIES.SP500
  const last = PRICE_DATES.length - 1

  return Object.fromEntries(
    PERF_RANGES.map((range) => {
      const s = startIndex(range)
      // Every trading day for a month or three; each week's last trading day for longer ranges
      const daily = range === '1M' || range === '3M'
      const idx: number[] = []
      for (let i = s; i <= last; i++) if (daily || i === s || i === last || weekOf(PRICE_DATES[i + 1]) !== weekOf(PRICE_DATES[i])) idx.push(i)

      const rows = idx.map((i) => ({
        date: PRICE_DATES[i],
        portfolio: total > 0 ? round1(priced.reduce((sum, h) => sum + (h.value / total) * (PRICE_SERIES[h.ticker][i] / PRICE_SERIES[h.ticker][s] - 1), 0) * 100) : 0,
        benchmark: round1((sp[i] / sp[s] - 1) * 100),
      }))
      // The last point is the period's return exactly as the fund tables give it, without the prices' rounding
      rows[rows.length - 1] = {
        date: PRICE_DATES[last],
        portfolio: round1(rangeChange((p) => weightedReturn(holdings, p), range)),
        benchmark: round1(rangeChange((p) => periodReturnOf(SP500.returns, p), range)),
      }
      return [range, rows]
    }),
  ) as Record<PerfRange, PerfRow[]>
}

/** The portfolio's change this year and the S&P 500's, rounded as the chart shows them, and the gap between them */
export function ytdComparison(holdings: Holding[]) {
  const portfolio = round1(weightedReturn(holdings, 'YTD'))
  const benchmark = round1(periodReturnOf(SP500.returns, 'YTD'))
  return { portfolio, benchmark, gap: round1(portfolio - benchmark) }
}

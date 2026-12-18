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

/** Asset Class Performance's ranges: every period the fund tables show but ten years, which the price history doesn't reach */
export type ClassRange = Exclude<Period, '10Y'>
export const CLASS_RANGES: ClassRange[] = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y']

export type PerfRow = { date: string; portfolio: number; benchmark: number }

const round1 = (n: number) => Math.round(n * 10) / 10
const round2 = (n: number) => Math.round(n * 100) / 100
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The same day some months back, or that month's last day when it is shorter */
function monthsBack(d: Date, months: number) {
  const last = new Date(d.getFullYear(), d.getMonth() - months + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() - months, Math.min(d.getDate(), last))
}

/** The close a range is measured from: the last trading day on or before the same date back, or last year's final close */
function startIndex(range: ClassRange): number {
  const end = new Date(`${MARKET_AS_OF}T12:00:00`)
  const months = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '3Y': 36, '5Y': 60 }
  const target = range === 'YTD' ? `${end.getFullYear() - 1}-12-31` : isoOf(monthsBack(end, months[range]))
  let i = 0
  while (i + 1 < PRICE_DATES.length && PRICE_DATES[i + 1] <= target) i++
  return i
}

/** Monday-based week number, to find each week's last trading day */
const weekOf = (iso: string) => Math.floor((Date.parse(iso) / 86_400_000 + 3) / 7)

/** Change over a range, in %, from a set of period returns; three and five years compound the yearly figure */
function rangeChange(ret: (p: Period) => number, range: ClassRange): number {
  const years = range === '3Y' ? 3 : range === '5Y' ? 5 : 0
  return years ? ((1 + ret(range) / 100) ** years - 1) * 100 : ret(range)
}

/** The closes a range's chart is drawn from: every trading day for a month or three, each week's last trading day beyond */
function sampleIndexes(range: ClassRange): number[] {
  const s = startIndex(range)
  const last = PRICE_DATES.length - 1
  const daily = range === '1M' || range === '3M'
  const idx: number[] = []
  for (let i = s; i <= last; i++) if (daily || i === s || i === last || weekOf(PRICE_DATES[i + 1]) !== weekOf(PRICE_DATES[i])) idx.push(i)
  return idx
}

/** A mix of holdings as % change from the range's start at each sampled close, ending on the period's return exactly */
function changeLine(holdings: Holding[], idx: number[], range: ClassRange): number[] {
  const priced = holdings.filter((h) => PRICE_SERIES[h.ticker] && h.value > 0)
  const total = priced.reduce((sum, h) => sum + h.value, 0)
  const s = idx[0]
  const values = idx.map((i) => (total > 0 ? round2(priced.reduce((sum, h) => sum + (h.value / total) * (PRICE_SERIES[h.ticker][i] / PRICE_SERIES[h.ticker][s] - 1), 0) * 100) : 0))
  values[values.length - 1] = round2(rangeChange((p) => weightedReturn(holdings, p), range))
  return values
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
      const idx = sampleIndexes(range)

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

/** A line on the Asset Class Performance chart: the whole portfolio, or the funds of one asset class */
export type ClassLine = { key: string; holdings: Holding[] }
export type ClassRow = { date: string; values: Record<string, number> }
/** One range's chart: its rows, the days the total's markers sit on, and the gap between markers in days */
export type ClassChart = { rows: ClassRow[]; marks: string[]; stepDays: number }

/** How far apart the markers sit on each range, counted back from the latest close */
const MARK_STEP: Record<ClassRange, { days?: number; months?: number }> = {
  '1M': { days: 7 },
  '3M': { days: 14 },
  '6M': { months: 1 },
  YTD: { months: 1 },
  '1Y': { months: 1 },
  '3Y': { months: 3 },
  '5Y': { months: 6 },
}

/** The sampled days nearest each step back from the latest close, and the range's first day */
function markDates(dates: string[], range: ClassRange) {
  const step = MARK_STEP[range]
  const stepDays = step.days ?? (step.months ?? 1) * 30.44
  const end = new Date(`${dates[dates.length - 1]}T12:00:00`)
  const first = Date.parse(dates[0])
  const marks = new Set([dates[0]])
  for (let k = 0; k < 400; k++) {
    const target = step.days ? end.getTime() - k * step.days * 86_400_000 : monthsBack(end, k * (step.months ?? 1)).getTime()
    // A step that would sit right beside the first day is left out, so markers stay evenly spaced
    if ((target - first) / 86_400_000 < stepDays * 0.6) break
    let near = dates.length - 1
    for (let j = dates.length - 1; j >= 0; j--) if (Math.abs(Date.parse(dates[j]) - target) < Math.abs(Date.parse(dates[near]) - target)) near = j
    marks.add(dates[near])
  }
  return { marks: [...marks].sort(), stepDays }
}

/**
 * The Asset Class Performance chart for every range: each line as % change from the range's start, from real closing
 * prices with dividends reinvested, each class's funds held in the proportions they are held now. Every line ends on the
 * period's return as the fund tables give it, compounded for three and five years so the line shows the whole change.
 */
export function classSeries(lines: ClassLine[]): Record<ClassRange, ClassChart> {
  return Object.fromEntries(
    CLASS_RANGES.map((range) => {
      const idx = sampleIndexes(range)
      const values = lines.map((l) => changeLine(l.holdings, idx, range))
      const rows = idx.map((i, n) => ({ date: PRICE_DATES[i], values: Object.fromEntries(lines.map((l, k) => [l.key, values[k][n]])) }))
      return [range, { rows, ...markDates(rows.map((r) => r.date), range) }]
    }),
  ) as Record<ClassRange, ClassChart>
}

import { fundCatalog } from '@/features/enrollment/investmentCatalog'
import { SDB_FUNDS } from './sdbFunds'
import { FUND_MARKET, MARKET_AS_OF, SP500_RETURNS } from './marketData'

/**
 * Plan investment lineup with performance and fee columns. Returns are the funds' real trailing returns from the market
 * data (marketData.ts, as of MARKET_AS_OF). Fund names, tickers, asset classes and expense ratios come from the shared
 * fund catalogue.
 */

/** Trailing total returns in %, dividends and capital gains reinvested; three years and longer are yearly averages */
export interface Returns {
  m1: number
  m3: number
  m6: number
  ytd: number
  y1: number
  y3: number
  y5: number
  y10: number
  /** Yearly average since the fund started; none for a benchmark measured over a shorter history */
  sinceInception: number | null
}

export interface PlanFund {
  ticker: string
  name: string
  /** Display category, e.g. "Large Cap Blend" */
  category: string
  /** Asset class used by filters and performance charts: the fund's Morningstar category group, as CORE lists them */
  assetClass: 'U.S. Equity' | 'International Equity' | 'Taxable Bond' | 'Sector Equity'
  cusip: string
  expenseRatioPct: number
  shareholderFeePct: number
  returns: Returns
  benchmark: { name: string; returns: Returns }
}

/** The market data's date, written the participant's way: Dec 11, 2026 */
export const marketAsOfLabel = (locale: string, month: 'short' | 'long' = 'short') =>
  new Date(`${MARKET_AS_OF}T12:00:00`).toLocaleDateString(locale, { month, day: 'numeric', year: 'numeric' })

/** The S&P 500, the benchmark the Investments page compares the portfolio with */
export const SP500 = { name: 'S&P 500 Index', returns: SP500_RETURNS }

/** What each plan fund is, and the index it is measured against; its returns come from the market data */
const META: Record<string, { category: string; assetClass: PlanFund['assetClass']; cusip: string; shareholderFeePct: number; benchmark: string }> = {
  VTSAX: { category: 'Large Cap Blend', assetClass: 'U.S. Equity', cusip: '922908728', shareholderFeePct: 0, benchmark: 'S&P 500 Index' },
  VIMAX: { category: 'Mid Cap Blend', assetClass: 'U.S. Equity', cusip: '922908645', shareholderFeePct: 0, benchmark: 'S&P MidCap 400' },
  VIGAX: { category: 'Large Cap Growth', assetClass: 'U.S. Equity', cusip: '921910501', shareholderFeePct: 0, benchmark: 'Russell 1000 Growth' },
  VSGAX: { category: 'Small Cap Growth', assetClass: 'U.S. Equity', cusip: '922908488', shareholderFeePct: 0, benchmark: 'Russell 2000 Growth' },
  VBTLX: { category: 'Intermediate Bond', assetClass: 'Taxable Bond', cusip: '921937835', shareholderFeePct: 0, benchmark: 'Bloomberg U.S. Aggregate Bond' },
  PONAX: { category: 'Multisector Bond', assetClass: 'Taxable Bond', cusip: '722005667', shareholderFeePct: 0, benchmark: 'Bloomberg U.S. Aggregate Bond' },
  VWIGX: { category: 'Foreign Large Growth', assetClass: 'International Equity', cusip: '921910204', shareholderFeePct: 0, benchmark: 'MSCI ACWI ex-USA' },
  VEMAX: { category: 'Emerging Markets', assetClass: 'International Equity', cusip: '922042858', shareholderFeePct: 0, benchmark: 'MSCI Emerging Markets' },
  // A real estate fund: Morningstar's Real Estate category sits in its Sector Equity group
  VGSLX: { category: 'Real Estate', assetClass: 'Sector Equity', cusip: '922908553', shareholderFeePct: 0, benchmark: 'MSCI US IMI Real Estate 25/50' },
}

export const PLAN_FUNDS: PlanFund[] = fundCatalog.flatMap((f) => {
  const m = META[f.ticker]
  const market = FUND_MARKET[f.ticker]
  if (!m || !market) return []
  const { benchmark, ...rest } = m
  return [{ ticker: f.ticker, name: f.name, expenseRatioPct: parseFloat(f.expense), ...rest, returns: market.returns, benchmark: { name: benchmark, returns: market.benchmark } }]
})

export const ASSET_CLASSES = Array.from(new Set(PLAN_FUNDS.map((f) => f.assetClass)))

/** Core plan funds and, for tickers prefixed `SDB:`, Self-Directed Brokerage funds. */
export const fundByTicker = (ticker: string): PlanFund | undefined => PLAN_FUNDS.find((f) => f.ticker === ticker) ?? SDB_FUNDS.find((f) => f.ticker === ticker)

/** Cost per $1,000 invested for an expense ratio. */
export const per1000 = (pct: number) => (pct * 10).toFixed(2)

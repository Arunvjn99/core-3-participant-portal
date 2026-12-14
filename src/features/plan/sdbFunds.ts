import type { SourceFundAllocation } from '@/features/enrollment/investmentCatalog'
import type { PlanFund } from './planFunds'
import { FUND_MARKET } from './marketData'

/**
 * Investments available through the Self-Directed Brokerage (SDB) window, shown once a participant opts in, matching
 * the Core 2.0 prototype's SDB lineup. Returns are the funds' real trailing returns from the market data (marketData.ts);
 * fees, CUSIPs and account numbers are illustrative. Real SDB investments come from the brokerage provider.
 */
export type SdbAccount = { status: 'active'; numbers: string[] } | { status: 'not_activated' }

export interface SdbFund extends PlanFund {
  sdb: true
  account: SdbAccount
}

/** A fund's real returns, and its benchmark's over the same dates */
const market = (ticker: string, benchmark: string) => ({ returns: FUND_MARKET[ticker].returns, benchmark: { name: benchmark, returns: FUND_MARKET[ticker].benchmark } })

/** Tickers are prefixed with `SDB:` so they never collide with core plan funds. */
export const SDB_FUNDS: SdbFund[] = [
  {
    sdb: true, ticker: 'SDB:FSMDX', name: 'Fidelity Mid Cap Index Fund (FSMDX)', category: 'Mid Cap', assetClass: 'U.S. Equity', cusip: '316146489',
    expenseRatioPct: 0.03, shareholderFeePct: 0, account: { status: 'not_activated' },
    ...market('SDB:FSMDX', 'Russell Midcap Index'),
  },
  {
    sdb: true, ticker: 'SDB:NTIAX', name: 'Columbia Mid Cap Index Fund (NTIAX)', category: 'Mid Cap', assetClass: 'U.S. Equity', cusip: '19765P489',
    expenseRatioPct: 0.2, shareholderFeePct: 0, account: { status: 'active', numbers: ['ENROLL3456'] },
    ...market('SDB:NTIAX', 'S&P MidCap 400 Index'),
  },
  {
    sdb: true, ticker: 'SDB:PESPX', name: 'BNY Mellon Mid Cap Index Shares (PESPX)', category: 'Mid Cap', assetClass: 'U.S. Equity', cusip: '05589H107',
    expenseRatioPct: 0.29, shareholderFeePct: 0, account: { status: 'not_activated' },
    ...market('SDB:PESPX', 'S&P MidCap 400 Index'),
  },
  {
    sdb: true, ticker: 'SDB:FMIF', name: 'Franklin Managed Income Fund', category: 'Large Cap', assetClass: 'U.S. Equity', cusip: '354026106',
    expenseRatioPct: 0.62, shareholderFeePct: 0, account: { status: 'active', numbers: ['ENROLL04456', 'ENROLL34354'] },
    ...market('SDB:FMIF', '60/40 Stock and Bond Blend'),
  },
]

export const isSdbTicker = (ticker: string) => ticker.startsWith('SDB:')
export const sdbFundByTicker = (ticker: string) => SDB_FUNDS.find((f) => f.ticker === ticker)

/** SDB funds in the shape the enrolment allocation table uses. */
export const sdbCatalog: SourceFundAllocation[] = SDB_FUNDS.map((f) => ({
  name: f.name,
  ticker: f.ticker,
  expense: `${f.expenseRatioPct.toFixed(2)}%`,
  assetClass: 'SDB',
  color: 'var(--chart-amber)',
  allocation: 0,
}))

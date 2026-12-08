import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, Download, Layers, Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { downloadCsv } from '@/features/plan/downloadCsv'
import { PLAN_DEFAULT_ALLOCATION } from '@/features/plan/electionsData'
import { PLANS, allHoldings, holdingsFor, investedBalance, type Holding } from './portfolioData'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { FIELD, TABLE_HEAD, TABLE_WRAP } from '@/features/investments/invStyles'

type SortKey = 'name' | 'assetClass' | 'ytd' | 'invested' | 'current' | 'gain' | 'units'

const gain = (h: Holding) => h.value - investedBalance(h)

/** The participant's holdings with search, sorting, plan filter and CSV export. Sample data. */
export function PortfolioInvestmentsTable() {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const election = useElectionsStore((s) => s.investment)
  const [planId, setPlanId] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'current', dir: 'desc' })

  const holdings = useMemo(() => {
    const k = allHoldings(election)
    if (planId === '401k') return k
    const ps = holdingsFor(PLANS[1].balance, PLAN_DEFAULT_ALLOCATION)
    if (planId === 'profit-sharing') return ps
    const map = new Map<string, Holding>()
    for (const h of [...k, ...ps]) {
      const cur = map.get(h.ticker)
      if (cur) map.set(h.ticker, { ...cur, value: cur.value + h.value, units: Math.round((cur.units + h.units) * 1000) / 1000 })
      else map.set(h.ticker, h)
    }
    return [...map.values()]
  }, [election, planId])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const val = (h: Holding): number | string => {
      switch (sort.key) {
        case 'name': return h.fund.name
        case 'assetClass': return h.fund.assetClass
        case 'ytd': return h.fund.returns.ytd
        case 'invested': return investedBalance(h)
        case 'current': return h.value
        case 'gain': return gain(h)
        case 'units': return h.units
      }
    }
    return holdings
      .filter((h) => !q || h.fund.name.toLowerCase().includes(q) || h.fund.cusip.includes(q) || h.ticker.toLowerCase().includes(q))
      .sort((a, b) => {
        const x = val(a)
        const y = val(b)
        const c = typeof x === 'string' ? x.localeCompare(String(y)) : (x as number) - (y as number)
        return sort.dir === 'asc' ? c : -c
      })
  }, [holdings, query, sort])

  const money = (v: number) => `$${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const signed = (v: number) => `${v >= 0 ? '+' : '-'}${money(Math.abs(v))}`
  const totals = rows.reduce((a, h) => ({ invested: a.invested + investedBalance(h), current: a.current + h.value }), { invested: 0, current: 0 })

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' || key === 'assetClass' ? 'asc' : 'desc' }))
  const th = (key: SortKey, align: 'left' | 'right' = 'right') => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cn('px-3 py-2 font-semibold', align === 'right' ? 'text-right' : 'text-left')}>
      <button type="button" onClick={() => toggle(key)} className="inline-flex items-center gap-1 uppercase">
        {t(`portfolio.inv.col_${key}`)}
        {sort.key === key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
      </button>
    </th>
  )

  const exportCsv = () =>
    downloadCsv('portfolio-investments.csv', [
      ['Investment name', 'Asset class', 'CUSIP', 'Fund return YTD %', 'Invested balance', 'Current balance', 'Gain/loss', 'Unit balance'],
      ...rows.map((h) => [h.fund.name, h.fund.assetClass, h.fund.cusip, h.fund.returns.ytd, investedBalance(h), h.value, gain(h).toFixed(2), h.units]),
    ])

  const field = FIELD

  return (
    <CenterCard>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <CenterCardHeader Icon={Layers} title={t('portfolio.inv.title')} className="mb-0" />
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="w-full sm:w-auto">
            <span className="sr-only">{t('portfolio.select_plan')}</span>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={`${field} w-full sm:w-auto`}>
              <option value="all">{t('portfolio.all_plans')}</option>
              {PLANS.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="relative min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">{t('portfolio.inv.search')}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('portfolio.inv.search')} className={`${field} w-full pl-9 sm:w-56`} />
          </label>
          <button type="button" onClick={exportCsv} className={cn(PILL_SECONDARY, 'h-9 gap-1.5 px-4 text-[13px]')}>
            <Download className="h-4 w-4" aria-hidden /> {t('plan.funds.export')}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">{t('plan.funds.none')}</p>
      ) : (
        <div className={TABLE_WRAP}>
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className={TABLE_HEAD}>
              <tr>
                {th('name', 'left')}
                {th('assetClass', 'left')}
                <th scope="col" className="px-3 py-2 text-left font-semibold">{t('portfolio.inv.col_cusip')}</th>
                {th('ytd')}
                {th('invested')}
                {th('current')}
                {th('gain')}
                {th('units')}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {rows.map((h) => {
                const g = gain(h)
                return (
                  <tr key={h.ticker}>
                    <th scope="row" className="px-3 py-2.5 font-medium text-gray-900 dark:text-white">{h.fund.name}</th>
                    <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">{h.fund.assetClass}</td>
                    <td className="px-3 py-2.5 tabular-nums text-gray-600 dark:text-gray-300">{h.fund.cusip}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{h.fund.returns.ytd.toFixed(2)}%</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{money(investedBalance(h))}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{money(h.value)}</td>
                    <td className={cn('px-3 py-2.5 text-right tabular-nums', g >= 0 ? 'text-green-700 dark:text-green-400' : 'text-red-600')}>{signed(g)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{h.units.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold dark:border-white/10 dark:bg-white/[0.04]">
                <td className="px-3 py-2.5" colSpan={4}>{t('portfolio.summary.total')}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{money(totals.invested)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{money(totals.current)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{signed(totals.current - totals.invested)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t('portfolio.sample_note')}</p>
    </CenterCard>
  )
}

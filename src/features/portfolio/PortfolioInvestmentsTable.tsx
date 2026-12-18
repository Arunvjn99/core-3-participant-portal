import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { downloadCsv } from '@/features/plan/downloadCsv'
import { allPlanHoldings, investedBalance, planHoldings, type Holding } from './portfolioData'
import { useAccounts } from './usePlanAccount'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { FIELD, TABLE_HEAD, TABLE_ROW, TABLE_WRAP } from '@/features/investments/invStyles'
import { ClassName, InvHeader } from '@/features/investments/invUi'

type SortKey = 'name' | 'assetClass' | 'ytd' | 'invested' | 'current' | 'gain' | 'units'

const gain = (h: Holding) => h.value - investedBalance(h)

/**
 * The participant's holdings with search, sorting, plan filter and CSV export. Wide screens get the table; phones get
 * one card per fund with the same figures, so nothing scrolls sideways.
 */
export function PortfolioInvestmentsTable() {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const election = useElectionsStore((s) => s.investment)
  // All Plans adds up to the Total Balance at the top of the page; each plan to its own balance
  const { plans } = useAccounts()
  const [planId, setPlanId] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'current', dir: 'desc' })

  const plan = plans.find((p) => p.id === planId)
  const holdings = plan ? planHoldings(election, plan) : allPlanHoldings(election)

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
  const ret = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(2)}%`
  const units = (v: number) => v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 3 })
  const gainTone = (v: number) => (v >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300')
  const totals = rows.reduce((a, h) => ({ invested: a.invested + investedBalance(h), current: a.current + h.value }), { invested: 0, current: 0 })

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' || key === 'assetClass' ? 'asc' : 'desc' }))
  const th = (key: SortKey, align: 'left' | 'right' = 'right') => {
    const on = sort.key === key
    const Icon = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
    return (
      <th scope="col" aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cn('px-3 py-3 first:pl-4 font-semibold', align === 'right' ? 'text-right' : 'text-left')}>
        <button type="button" onClick={() => toggle(key)} className={cn('group inline-flex items-center gap-1.5 whitespace-nowrap rounded hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:text-white', on && 'text-slate-900 dark:text-white')}>
          {t(`portfolio.inv.col_${key}`)}
          <Icon aria-hidden className={cn('h-3.5 w-3.5 shrink-0', on ? 'text-blue-600 dark:text-blue-300' : 'text-slate-400 opacity-60 group-hover:opacity-100')} />
        </button>
      </th>
    )
  }

  const exportCsv = () =>
    downloadCsv('portfolio-investments.csv', [
      ['Investment name', 'Asset class', 'CUSIP', 'Fund return YTD %', 'Unit balance', 'Invested balance', 'Current balance', 'Gain/loss'],
      ...rows.map((h) => [h.fund.name, h.fund.assetClass, h.fund.cusip, h.fund.returns.ytd, h.units, investedBalance(h), h.value, gain(h).toFixed(2)]),
    ])

  return (
    <CenterCard>
      <InvHeader title={t('portfolio.inv.title')} className="mb-4" />

      {/* Search first, then which plan, then the export on the far right */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-full sm:basis-auto xl:max-w-sm">
          <span className="sr-only">{t('portfolio.inv.search')}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('portfolio.inv.search')} className={cn(FIELD, 'h-10 w-full pl-9')} />
        </label>
        <label className="min-w-0 flex-1 sm:flex-none">
          <span className="sr-only">{t('portfolio.select_plan')}</span>
          <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={cn(FIELD, 'h-10 w-full sm:w-auto')}>
            <option value="all">{t('portfolio.all_plans')}</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={exportCsv} className={cn(PILL_SECONDARY, 'h-10 shrink-0 gap-1.5 px-4 text-[13px] shadow-none sm:ml-auto')}>
          <Download className="h-4 w-4" aria-hidden /> {t('plan.funds.export')}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">{t('plan.funds.none')}</p>
      ) : (
        <>
          {/* 1280 and wider: the table */}
          <div className={cn(TABLE_WRAP, 'hidden xl:block')}>
            <table className="w-full min-w-[56rem] text-left text-[14px]">
              <thead className={TABLE_HEAD}>
                <tr>
                  {th('name', 'left')}
                  {th('assetClass', 'left')}
                  <th scope="col" className="px-3 py-3 text-left font-semibold">{t('portfolio.inv.col_cusip')}</th>
                  {th('ytd')}
                  {th('units')}
                  {th('invested')}
                  {th('current')}
                  {th('gain')}
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => {
                  const g = gain(h)
                  return (
                    <tr key={h.ticker} className={TABLE_ROW}>
                      <th scope="row" className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">{h.fund.name}</th>
                      <td className="whitespace-nowrap px-3 py-3.5 text-slate-700 dark:text-slate-200"><ClassName cls={h.fund.assetClass} /></td>
                      <td className="px-4 py-3.5 tabular-nums text-slate-500 dark:text-slate-400">{h.fund.cusip}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-900 dark:text-white">{ret(h.fund.returns.ytd)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-200">{units(h.units)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-200">{money(investedBalance(h))}</td>
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{money(h.value)}</td>
                      <td className={cn('px-3 py-3.5 text-right font-medium tabular-nums', gainTone(g))}>{signed(g)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-white">
                  <td className="px-4 py-3.5" colSpan={5}>{t('portfolio.summary.total')}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums">{money(totals.invested)}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums">{money(totals.current)}</td>
                  <td className={cn('px-3 py-3.5 text-right tabular-nums', gainTone(totals.current - totals.invested))}>{signed(totals.current - totals.invested)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Below 1280 the eight columns no longer fit: a card per fund (two across from 640), the current balance up top */}
          <ul className="grid gap-3 sm:grid-cols-2 xl:hidden">
            {rows.map((h) => {
              const g = gain(h)
              return (
                <li key={h.ticker} className="rounded-xl p-4 ring-1 ring-slate-200/70 dark:ring-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug text-slate-900 dark:text-white">{h.fund.name}</p>
                      <ClassName cls={h.fund.assetClass} className="mt-1 text-[13px] text-slate-600 dark:text-slate-300" />
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-slate-900 dark:text-white">{money(h.value)}</p>
                      <p className={cn('text-[13px] font-medium tabular-nums', gainTone(g))}>{signed(g)}</p>
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-200/70 pt-3 text-[13px] dark:border-white/10">
                    {[
                      ['ytd', ret(h.fund.returns.ytd)],
                      ['units', units(h.units)],
                      ['invested', money(investedBalance(h))],
                      ['cusip', h.fund.cusip],
                    ].map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="text-slate-500 dark:text-slate-400">{t(`portfolio.inv.col_${k}`)}</dt>
                        <dd className="tabular-nums text-slate-900 dark:text-white">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              )
            })}
            <li className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 sm:col-span-2 font-semibold text-slate-900 ring-1 ring-slate-200/70 dark:bg-white/[0.04] dark:text-white dark:ring-white/10">
              <span>{t('portfolio.summary.total')}</span>
              <span className="text-right tabular-nums">
                {money(totals.current)}
                <span className={cn('block text-[13px] font-medium', gainTone(totals.current - totals.invested))}>{signed(totals.current - totals.invested)}</span>
              </span>
            </li>
          </ul>
        </>
      )}
    </CenterCard>
  )
}

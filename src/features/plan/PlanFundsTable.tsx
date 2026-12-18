import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, Search } from 'lucide-react'
import { getAppDateLocale } from '@/lib/dateLocale'
import { cn } from '@/lib/cn'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { FIELD, TABLE_HEAD, TABLE_ROW, TABLE_WRAP } from '@/features/investments/invStyles'
import { classLabel } from '@/features/investments/assetClasses'
import { ASSET_CLASSES, PLAN_FUNDS, marketAsOfLabel, per1000, type Returns } from './planFunds'
import { downloadCsv } from './downloadCsv'
import { SDB_FUNDS, type SdbFund } from './sdbFunds'

type SortKey = 'y1' | 'ytd' | 'y5' | 'y10' | 'expense'

const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(2)}%`)

/** Plan investment lineup: search, asset-class filter, sortable returns, fees and benchmarks. Returns are real, as of the market data's close. */
export function PlanFundsTable({ showHeading = true, includeSdb = false }: { showHeading?: boolean; includeSdb?: boolean }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [assetClass, setAssetClass] = useState('')
  const [sort, setSort] = useState<SortKey>('y1')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const key = (f: (typeof PLAN_FUNDS)[number]) => (sort === 'expense' ? -f.expenseRatioPct : f.returns[sort as Exclude<SortKey, 'expense'>])
    const all = includeSdb ? [...PLAN_FUNDS, ...SDB_FUNDS] : PLAN_FUNDS
    return all.filter((f) => (!assetClass || f.assetClass === assetClass) && (!q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q) || f.ticker.toLowerCase().includes(q) || f.cusip.includes(q))).sort((a, b) => key(b) - key(a))
  }, [query, assetClass, sort, includeSdb])

  const exportCsv = () =>
    downloadCsv('plan-investments.csv', [
      ['Fund', 'Category', 'Asset class', 'CUSIP', 'YTD %', '1 yr %', '5 yr %', '10 yr %', 'Since inception %', 'Expense ratio %', 'Per $1,000', 'Shareholder-type fees %'],
      ...rows.map((f) => [f.name, f.category, f.assetClass, f.cusip, f.returns.ytd, f.returns.y1, f.returns.y5, f.returns.y10, f.returns.sinceInception ?? '', f.expenseRatioPct, per1000(f.expenseRatioPct), f.shareholderFeePct]),
    ])

  const field = cn(FIELD, 'h-10')

  return (
    <div>
      {showHeading && <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">{t('plan.funds.sorted_by')}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">{t('plan.funds.search')}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('plan.funds.search')} className={`${field} w-full pl-9`} />
        </label>
        <label>
          <span className="sr-only">{t('plan.funds.asset_class')}</span>
          <select value={assetClass} onChange={(e) => setAssetClass(e.target.value)} className={field}>
            <option value="">{t('plan.funds.all_classes')}</option>
            {ASSET_CLASSES.map((c) => (
              <option key={c} value={c}>{classLabel(t, c)}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t('plan.funds.sort')}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={field}>
            {(['y1', 'ytd', 'y5', 'y10', 'expense'] as const).map((k) => (
              <option key={k} value={k}>{t(`plan.funds.sort_${k}`)}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={exportCsv} className={cn(PILL_SECONDARY, 'h-10 shrink-0 gap-1.5 px-4 text-[13px] shadow-none')}>
          <Download className="h-4 w-4" aria-hidden /> {t('plan.funds.export')}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">{t('plan.funds.none')}</p>
      ) : (
        <div className={TABLE_WRAP}>
          <table className="w-full min-w-[52rem] text-left text-[14px]">
            <thead className={TABLE_HEAD}>
              <tr>
                <th scope="col" rowSpan={2} className="px-4 py-3 font-semibold">{t('plan.funds.col_fund')}</th>
                <th scope="col" rowSpan={2} className="px-3 py-3 text-right font-semibold">{t('plan.funds.col_ytd')}</th>
                <th scope="colgroup" colSpan={4} className="border-b border-slate-200/70 px-3 pb-1.5 pt-3 text-center font-semibold dark:border-white/10">{t('plan.funds.col_avg')}</th>
                <th scope="colgroup" colSpan={2} className="border-b border-slate-200/70 px-3 pb-1.5 pt-3 text-center font-semibold dark:border-white/10">{t('plan.funds.col_expense')}</th>
                <th scope="col" rowSpan={2} className="px-4 py-3 text-right font-semibold">{t('plan.funds.col_fees')}</th>
              </tr>
              <tr>
                {(['y1', 'y5', 'y10', 'inception'] as const).map((k) => (
                  <th key={k} scope="col" className="px-3 pb-3 pt-1.5 text-right font-semibold">{t(`plan.funds.col_${k}`)}</th>
                ))}
                <th scope="col" className="px-3 pb-3 pt-1.5 text-right font-semibold">{t('plan.funds.col_pct')}</th>
                <th scope="col" className="px-3 pb-3 pt-1.5 text-right font-semibold">{t('plan.funds.col_per1000')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <FundRows key={f.ticker} f={f} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[12px] text-slate-500 dark:text-slate-400">{t('plan.funds.sample_note', { date: marketAsOfLabel(getAppDateLocale()) })}</p>
    </div>
  )
}

function FundRows({ f }: { f: (typeof PLAN_FUNDS)[number] }) {
  const { t } = useTranslation()
  const cells = (r: Returns) => [r.ytd, r.y1, r.y5, r.y10, r.sinceInception]
  return (
    <>
      <tr className={TABLE_ROW}>
        <th scope="row" className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
          {f.name}
          {'sdb' in f ? (
            <SdbMeta f={f as SdbFund} />
          ) : (
            <span className="mt-0.5 block text-[12.5px] font-normal text-slate-500 dark:text-slate-400">{f.category} · {f.ticker}</span>
          )}
        </th>
        {cells(f.returns).map((v, i) => (
          <td key={i} className="px-3 py-3 text-right tabular-nums text-slate-900 dark:text-white">{pct(v)}</td>
        ))}
        <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-200">{pct(f.expenseRatioPct)}</td>
        <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-200">${per1000(f.expenseRatioPct)}</td>
        <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-200">{pct(f.shareholderFeePct)}</td>
      </tr>
      <tr className="bg-slate-50/70 text-[12.5px] text-slate-500 dark:bg-white/[0.02] dark:text-slate-400">
        <th scope="row" className="px-4 py-2 font-normal">{t('plan.funds.benchmark', { name: f.benchmark.name })}</th>
        {cells(f.benchmark.returns).map((v, i) => (
          <td key={i} className="px-3 py-2 text-right tabular-nums">{pct(v)}</td>
        ))}
        <td className="px-3 py-2 text-right">—</td>
        <td className="px-3 py-2 text-right">—</td>
        <td className="px-4 py-2 text-right">{t('plan.funds.na')}</td>
      </tr>
    </>
  )
}

/** Category, CUSIP and brokerage account status for an SDB fund. */
export function SdbMeta({ f }: { f: SdbFund }) {
  const { t } = useTranslation()
  return (
    <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
      {f.category} · <span className="font-semibold text-amber-700 dark:text-amber-400">{t('plan.sdb_funds.tag')}</span> · CUSIP {f.cusip}
      <span className="block">
        {f.account.status === 'active'
          ? t('plan.sdb_funds.account', { numbers: f.account.numbers.join(', ') })
          : t('plan.sdb_funds.not_activated')}
      </span>
    </span>
  )
}

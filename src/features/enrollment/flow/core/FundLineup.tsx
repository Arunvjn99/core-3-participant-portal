import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookOpen, Check, ChevronDown, Download, GitCompareArrows, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { PLAN_FUNDS, marketAsOfLabel, per1000, type PlanFund } from '@/features/plan/planFunds'
import { NAV } from '@/features/portfolio/portfolioData'
import { buildPdf, downloadBlob } from '@/features/documents/pdf'

/** Up to this many funds side by side */
const COMPARE_MAX = 3

const pct = (v: number) => `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(2)}%`
const unit = (ticker: string) => (NAV[ticker] !== undefined ? `$${NAV[ticker].toFixed(2)}` : '—')
const tone = (v: number) => (v < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white')

/**
 * The plan's fund lineup: every fund with its unit value and returns. A row opens to a short summary; ticked funds
 * can be compared side by side; the terms are explained under Definitions; the whole lineup downloads as a PDF.
 */
export function FundLineup() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)
  const [showDefs, setShowDefs] = useState(false)
  const k = (s: string, o?: Record<string, unknown>) => t(`enrollment.core.lineup.${s}`, o)

  const toggle = (ticker: string) =>
    setPicked((cur) => (cur.includes(ticker) ? cur.filter((x) => x !== ticker) : cur.length >= COMPARE_MAX ? cur : [...cur, ticker]))
  const compared = PLAN_FUNDS.filter((f) => picked.includes(f.ticker))

  const downloadPdf = () => {
    const lines = [
      `${k('col_fund')} | ${k('col_unit')} | ${k('col_ytd')} | ${k('col_y1')} | ${k('col_y5')} | ${k('y10')} | ${k('expense')}`,
      ...PLAN_FUNDS.map((f) => `${f.name} (${f.ticker}) | ${unit(f.ticker)} | ${pct(f.returns.ytd)} | ${pct(f.returns.y1)} | ${pct(f.returns.y5)} | ${pct(f.returns.y10)} | ${pct(f.expenseRatioPct)}`),
      '',
      k('past_note', { date: marketAsOfLabel(getAppDateLocale()) }),
    ]
    downloadBlob(buildPdf(k('pdf_title'), lines), 'fund-performance.pdf')
  }

  const action = 'inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white/5 dark:text-slate-200 dark:ring-white/15 dark:hover:bg-white/10'
  const th = 'px-2 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-gray-400'

  return (
    <section aria-labelledby="lineup-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 id="lineup-title" className="sr-only">{k('title')}</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-expanded={showDefs} aria-controls="lineup-defs" onClick={() => setShowDefs((v) => !v)} className={action}>
            <BookOpen className="h-3.5 w-3.5" aria-hidden />
            {k('definitions')}
          </button>
          <button type="button" onClick={downloadPdf} className={action}>
            <Download className="h-3.5 w-3.5" aria-hidden />
            {k('pdf')}
          </button>
        </div>
      </div>

      {/* What the columns mean, in plain words */}
      {showDefs && (
        <dl id="lineup-defs" className="mt-3 grid gap-x-4 gap-y-2 rounded-xl bg-slate-50 p-3 text-[12px] sm:grid-cols-2 dark:bg-white/[0.04]">
          {(['unit', 'ytd', 'annual', 'expense', 'benchmark'] as const).map((d) => (
            <div key={d}>
              <dt className="font-semibold text-slate-900 dark:text-white">{k(`def_${d}_t`)}</dt>
              <dd className="mt-0.5 leading-snug text-slate-600 dark:text-gray-300">{k(`def_${d}`)}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* Comparing: how many are ticked, and the way in */}
      <div className="mt-3 flex min-h-8 flex-wrap items-center justify-between gap-2 text-[12px] text-slate-500 dark:text-gray-400">
        <span>{picked.length === 0 ? k('compare_hint') : picked.length >= COMPARE_MAX ? k('compare_max') : k('compare_selected', { count: picked.length })}</span>
        {picked.length > 0 && (
          <span className="flex gap-2">
            <button type="button" onClick={() => { setPicked([]); setComparing(false) }} className="rounded-md px-1.5 font-semibold text-slate-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300">
              {k('compare_clear')}
            </button>
            <button
              type="button"
              disabled={picked.length < 2}
              onClick={() => setComparing(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-blue-600 px-3 font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-white/10 dark:disabled:text-gray-400"
            >
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden />
              {k('compare_n', { count: picked.length })}
            </button>
          </span>
        )}
      </div>

      {/* Side by side, once two or three are ticked */}
      {comparing && compared.length >= 2 && (
        <div className="mt-2 overflow-x-auto rounded-xl ring-1 ring-blue-200 dark:ring-blue-400/30">
          <div className="flex items-center justify-between gap-2 bg-blue-50/60 px-3 py-2 dark:bg-blue-500/10">
            <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{k('compare_title')}</p>
            <button type="button" onClick={() => setComparing(false)} aria-label={k('compare_close')} className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-white/10">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <table className="w-full min-w-[28rem] border-collapse bg-transparent text-[12px] [html[data-theme=dark]_&]:!bg-transparent">
            <thead className="[html[data-theme=dark]_&]:!bg-transparent">
              <tr className="[html[data-theme=dark]_&]:!bg-transparent">
                <th scope="col" className="sr-only">{k('measure')}</th>
                {compared.map((f) => (
                  <th key={f.ticker} scope="col" className="px-3 py-2 text-left align-bottom font-semibold text-slate-900 dark:text-white">
                    {f.name}
                    <span className="block text-[11px] font-normal text-slate-500 dark:text-gray-400">{f.ticker}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['col_unit', (f: PlanFund) => unit(f.ticker)],
                  ['col_ytd', (f: PlanFund) => pct(f.returns.ytd)],
                  ['col_y1', (f: PlanFund) => pct(f.returns.y1)],
                  ['col_y5', (f: PlanFund) => pct(f.returns.y5)],
                  ['y10', (f: PlanFund) => pct(f.returns.y10)],
                  ['expense', (f: PlanFund) => pct(f.expenseRatioPct)],
                  ['category', (f: PlanFund) => f.category],
                  ['benchmark', (f: PlanFund) => f.benchmark.name],
                ] as const
              ).map(([label, get]) => (
                <tr key={label} className="border-t border-slate-100 [html[data-theme=dark]_&]:!bg-transparent dark:border-white/10">
                  <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-medium text-slate-500 dark:text-gray-400">{k(label)}</th>
                  {compared.map((f) => (
                    <td key={f.ticker} className="px-3 py-1.5 tabular-nums text-slate-900 dark:text-white">{get(f)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* The lineup */}
      <div className="mt-2 overflow-x-auto rounded-xl ring-1 ring-slate-200 dark:ring-white/10">
        <table className="w-full border-collapse bg-transparent text-[13px] [html[data-theme=dark]_&]:!bg-transparent">
          <thead className="bg-slate-50 [html[data-theme=dark]_&]:!bg-white/[0.04]">
            <tr className="[html[data-theme=dark]_&]:!bg-transparent">
              <th scope="col" className="w-8 px-2 py-2"><span className="sr-only">{k('compare')}</span></th>
              <th scope="col" className={cn(th, 'text-left')}>{k('col_fund')}</th>
              <th scope="col" className={th}>{k('col_unit')}</th>
              <th scope="col" className={cn(th, 'hidden sm:table-cell')}>{k('col_ytd')}</th>
              <th scope="col" className={th}>{k('col_y1')}</th>
              <th scope="col" className={cn(th, 'hidden sm:table-cell')}>{k('col_y5')}</th>
              <th scope="col" className="w-8 px-2 py-2"><span className="sr-only">{k('details')}</span></th>
            </tr>
          </thead>
          <tbody>
            {PLAN_FUNDS.map((f) => {
              const on = picked.includes(f.ticker)
              const isOpen = open === f.ticker
              const full = !on && picked.length >= COMPARE_MAX
              return (
                <Fragment key={f.ticker}>
                  <tr className="border-t border-slate-100 [html[data-theme=dark]_&]:!bg-transparent [html[data-theme=dark]_&]:hover:!bg-transparent dark:border-white/10">
                    <td className="px-2 py-2 align-middle">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={k('compare_pick', { name: f.name })}
                        disabled={full}
                        onClick={() => toggle(f.ticker)}
                        className={cn('flex h-4 w-4 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-40', on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white dark:border-gray-600 dark:bg-transparent')}
                      >
                        {on && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                      </button>
                    </td>
                    <th scope="row" className="px-2 py-2 text-left font-normal">
                      <span className="block max-w-[6.25rem] truncate text-[13px] font-medium text-slate-900 sm:max-w-none dark:text-white" title={f.name}>{f.name}</span>
                      <span className="block max-w-[6.25rem] truncate text-[11px] text-slate-500 sm:max-w-none dark:text-gray-400">{`${f.ticker} · ${f.category}`}</span>
                    </th>
                    <td className="px-2 py-2 text-right tabular-nums text-slate-900 dark:text-white">{unit(f.ticker)}</td>
                    <td className={cn('hidden px-2 py-2 text-right tabular-nums sm:table-cell', tone(f.returns.ytd))}>{pct(f.returns.ytd)}</td>
                    <td className={cn('px-2 py-2 text-right tabular-nums', tone(f.returns.y1))}>{pct(f.returns.y1)}</td>
                    <td className={cn('hidden px-2 py-2 text-right tabular-nums sm:table-cell', tone(f.returns.y5))}>{pct(f.returns.y5)}</td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`lineup-${f.ticker}`}
                        aria-label={k('details_for', { name: f.name })}
                        onClick={() => setOpen(isOpen ? null : f.ticker)}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-white/10"
                      >
                        <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                      </button>
                    </td>
                  </tr>
                  {/* A short summary of the fund */}
                  {isOpen && (
                    <tr id={`lineup-${f.ticker}`} className="[html[data-theme=dark]_&]:!bg-transparent">
                      <td colSpan={7} className="bg-slate-50/70 px-3 pb-3 pt-1 dark:bg-white/[0.03]">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px] sm:grid-cols-3">
                          {(
                            [
                              ['category', f.category],
                              ['asset_class', f.assetClass],
                              ['cusip', f.cusip],
                              ['expense', `${pct(f.expenseRatioPct)} · ${k('per1000', { amount: `$${per1000(f.expenseRatioPct)}` })}`],
                              ['y10', pct(f.returns.y10)],
                              ['inception', f.returns.sinceInception === null ? '—' : pct(f.returns.sinceInception)],
                            ] as const
                          ).map(([label, v]) => (
                            <div key={label}>
                              <dt className="text-slate-500 dark:text-gray-400">{k(label)}</dt>
                              <dd className="font-medium tabular-nums text-slate-900 dark:text-white">{v}</dd>
                            </div>
                          ))}
                          <div className="col-span-2 sm:col-span-3">
                            <dt className="text-slate-500 dark:text-gray-400">{k('benchmark')}</dt>
                            <dd className="font-medium text-slate-900 dark:text-white">{`${f.benchmark.name} · ${k('col_y1')} ${pct(f.benchmark.returns.y1)}`}</dd>
                          </div>
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500 dark:text-gray-400">{k('past_note', { date: marketAsOfLabel(getAppDateLocale()) })}</p>
    </section>
  )
}

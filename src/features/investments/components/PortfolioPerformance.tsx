import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'framer-motion'
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, ReferenceLine, Tooltip, ResponsiveContainer } from 'recharts'
import { LineChart as LineChartIcon, TrendingDown, TrendingUp } from 'lucide-react'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { cn } from '@/lib/cn'
import { SECTION_SUB, smallChip } from '../invStyles'
import { PERF_RANGES, performanceSeries, type PerfRange, type PerfRow } from '../performanceSeries'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { marketAsOfLabel } from '@/features/plan/planFunds'
import { allPlanHoldings } from '@/features/portfolio/portfolioData'
import { useAccounts } from '@/features/portfolio/usePlanAccount'

const TICK_FILL = '#94a3b8' // muted ink that reads on light and dark (Recharts needs a literal)

type Row = PerfRow

/** Round tick values that always include 0, the start of the period. A small dip below 0
 *  gets just enough room to show, not a whole empty band down to the next round number. */
function niceScale(values: number[]) {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const raw = (hi - lo) / 4 || 1
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const max = Math.ceil(hi / step) * step
  const min = lo < 0 ? Math.max(Math.floor(lo / step) * step, lo - (max - lo) * 0.05) : 0
  const ticks: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { domain: [min, max] as [number, number], ticks }
}

/** Four evenly spaced dates, or the first point of each new year on the five year view */
function pickTicks(rows: Row[], range: string) {
  // Five years: each year's label where that year begins, as a time axis reads
  if (range === '5Y') return rows.filter((r, i) => i > 0 && r.date.slice(0, 4) !== rows[i - 1].date.slice(0, 4)).map((r) => r.date)
  const last = rows.length - 1
  return [0, 1, 2, 3].map((i) => rows[Math.round((i * last) / 3)].date)
}

const asDate = (iso: string) => new Date(`${iso}T12:00:00`)

function PortfolioPerformance() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const reduce = useReducedMotion()
  const [range, setRange] = useState<PerfRange>('1Y')

  // The participant's own funds across every plan, the same holdings as the table below and the Total Balance above;
  // they change when the investment election or a plan's balance does
  const election = useElectionsStore((s) => s.investment)
  const total = useAccounts().balance
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const byRange = useMemo(() => performanceSeries(allPlanHoldings(election)), [election, total])
  const rows = byRange[range]

  const fmt = useMemo(() => {
    const pct1 = new Intl.NumberFormat(lang, { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const pct0 = new Intl.NumberFormat(lang, { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 0 })
    const pts = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const full = new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', year: 'numeric' })
    const day = new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' })
    const month = new Intl.DateTimeFormat(lang, { month: 'short' })
    const monthYear = new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric' })
    const year = new Intl.DateTimeFormat(lang, { year: 'numeric' })
    return { pct1, pct0, pts, full, day, month, monthYear, year }
  }, [lang])

  const end = rows[rows.length - 1]
  const gap = Math.round((end.portfolio - end.benchmark) * 10) / 10
  const ahead = gap >= 0
  const scale = niceScale(rows.flatMap((r) => [r.portfolio, r.benchmark]))
  const ticks = pickTicks(rows, range)

  const tickLabel = (iso: string) => {
    const d = asDate(iso)
    if (range === '5Y') return fmt.year.format(d)
    if (range === '1Y') return iso === ticks[0] || iso === ticks[ticks.length - 1] ? fmt.monthYear.format(d) : fmt.month.format(d)
    return fmt.day.format(d)
  }

  const series = [
    { key: 'portfolio' as const, label: t('investments.performance_portfolio'), value: end.portfolio },
    { key: 'benchmark' as const, label: t('investments.performance_benchmark'), value: end.benchmark },
  ]

  return (
    <CenterCard className="flex h-full flex-col">
      <CenterCardHeader Icon={LineChartIcon} title={t('investments.performance_title')} />
      <p className={SECTION_SUB}>{t('investments.performance_subtitle', { date: marketAsOfLabel(lang) })}</p>

      <div role="radiogroup" aria-label={t('investments.performance_range')} className="mb-4 flex flex-wrap gap-1.5">
        {PERF_RANGES.map((key) => (
          <button key={key} type="button" role="radio" aria-checked={range === key} onClick={() => setRange(key)} className={smallChip(range === key)}>
            {key}
          </button>
        ))}
      </div>

      {/* The two totals double as the legend: the swatch beside each name matches its line */}
      <dl className="mb-4 grid grid-cols-2 divide-x divide-slate-900/[0.08] border-y border-slate-900/[0.08] dark:divide-white/10 dark:border-white/10">
        {series.map((s, i) => (
          <div key={s.key} className={cn('min-w-0 py-3', i === 0 ? 'pr-4' : 'pl-4')}>
            <dt className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <svg aria-hidden width="18" height="4" className="shrink-0">
                <line x1="1" y1="2" x2="17" y2="2" stroke={s.key === 'portfolio' ? 'var(--chart-blue)' : 'var(--chart-gray)'} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={s.key === 'portfolio' ? undefined : '3 4'} />
              </svg>
              <span className="truncate">{s.label}</span>
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[24px] font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">{fmt.pct1.format(s.value / 100)}</span>
              {i === 0 && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium',
                    ahead ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
                  )}
                >
                  {ahead ? <TrendingUp aria-hidden className="h-3 w-3" /> : <TrendingDown aria-hidden className="h-3 w-3" />}
                  {t(ahead ? 'investments.performance_ahead' : 'investments.performance_behind', { pts: fmt.pts.format(Math.abs(gap)) })}
                </span>
              )}
            </dd>
            {/* Five years also as a yearly rate: the figure Asset Class Performance shows for 5Y */}
            {range === '5Y' && (
              <dd className="mt-0.5 text-[12px] text-slate-500 tabular-nums dark:text-slate-400">
                {t('investments.performance_per_year', { pct: fmt.pct1.format(((1 + s.value / 100) ** (1 / 5) - 1)) })}
              </dd>
            )}
          </div>
        ))}
      </dl>

      <div aria-hidden className="h-[240px] w-full min-w-0 lg:h-auto lg:min-h-[240px] lg:flex-1">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 440, height: 300 }}>
          <ComposedChart data={rows} margin={{ top: 6, right: 6, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <defs>
              <linearGradient id="perf-portfolio-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-blue)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--chart-blue)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="date"
              ticks={ticks}
              interval={0}
              axisLine={false}
              tickLine={false}
              height={26}
              tick={({ x, y, payload, index }) => (
                <text x={Number(x)} y={Number(y) + 12} fill={TICK_FILL} fontSize={11} textAnchor={range === '5Y' ? 'middle' : index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}>
                  {tickLabel(String(payload.value))}
                </text>
              )}
            />
            <YAxis
              domain={scale.domain}
              ticks={scale.ticks}
              axisLine={false}
              tickLine={false}
              width={46}
              tick={{ fontSize: 11, fill: TICK_FILL }}
              tickFormatter={(v: number) => fmt.pct0.format(v / 100)}
            />
            <ReferenceLine y={0} stroke="var(--chart-gray)" strokeOpacity={0.55} />
            <Tooltip
              cursor={{ stroke: 'var(--chart-gray)', strokeWidth: 1 }}
              wrapperStyle={{ outline: 'none' }}
              isAnimationActive={false}
              content={({ active, label }) => {
                const row = active ? rows.find((r) => r.date === label) : undefined
                if (!row) return null
                return (
                  <div className="min-w-[168px] rounded-xl bg-surface-card px-3 py-2.5 text-[12px] ring-1 ring-slate-200 dark:ring-white/15">
                    <p className="mb-1.5 font-medium text-slate-500 dark:text-slate-400">{fmt.full.format(asDate(row.date))}</p>
                    {series.map((s) => (
                      <p key={s.key} className="flex items-center justify-between gap-4 py-0.5">
                        <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                          <span aria-hidden className={cn('h-0.5 w-3 rounded-full', s.key === 'portfolio' ? 'bg-[var(--chart-blue)]' : 'bg-[var(--chart-gray)]')} />
                          {s.label}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{fmt.pct1.format(row[s.key] / 100)}</span>
                      </p>
                    ))}
                  </div>
                )
              }}
            />
            <Line
              type="monotone"
              dataKey="benchmark"
              stroke="var(--chart-gray)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              activeDot={{ r: 4, fill: 'var(--chart-gray)', stroke: 'var(--surface-card)', strokeWidth: 2 }}
              isAnimationActive={!reduce}
              animationDuration={600}
            />
            <Area
              type="monotone"
              dataKey="portfolio"
              stroke="var(--chart-blue)"
              strokeWidth={2.5}
              fill="url(#perf-portfolio-fill)"
              dot={false}
              activeDot={{ r: 5, fill: 'var(--chart-blue)', stroke: 'var(--surface-card)', strokeWidth: 2 }}
              isAnimationActive={!reduce}
              animationDuration={600}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Screen readers get the same points as a table */}
      <table className="sr-only">
        <caption>{t('investments.performance_title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('investments.performance_date')}</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.date}>
              <th scope="row">{fmt.full.format(asDate(r.date))}</th>
              <td>{fmt.pct1.format(r.portfolio / 100)}</td>
              <td>{fmt.pct1.format(r.benchmark / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CenterCard>
  )
}

export default PortfolioPerformance

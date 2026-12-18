import { useMemo, useState, useSyncExternalStore } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useReducedMotion } from 'framer-motion'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { marketAsOfLabel } from '@/features/plan/planFunds'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { niceScale } from '@/features/investments/chartScale'
import { classLabel } from '@/features/investments/assetClasses'
import { InvHeader, Segmented } from '@/features/investments/invUi'
import { CLASS_RANGES, classSeries, type ClassRange } from '@/features/investments/performanceSeries'
import { cn } from '@/lib/cn'
import { allPlanHoldings, byAssetClass } from './portfolioData'
import { useAccounts } from './usePlanAccount'

const TOTAL = 'total'
const TICK_FILL = '#94a3b8' // muted ink that reads on light and dark (Recharts needs a literal)

/** Phones: fewer dates under the chart, so the labels don't run into each other */
const NARROW = '(max-width: 639px)'
const onNarrowChange = (cb: () => void) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/**
 * Each line's colour for light and dark. The classes wear the pie's colours, deepened so a thin line reads on the card
 * and spread in lightness so every pair stays apart for colour-blind readers; the dashes tell them apart without colour.
 */
const LINE_VARS =
  '[--acp-total:#0B1533] [--acp-us:#CC3370] [--acp-intl:#DF7A2A] [--acp-bond:#765400] [--acp-re:#2F7FE8] [--acp-x0:#7C5CE0] [--acp-x1:#64748B] dark:[--acp-total:#E2E8F0] dark:[--acp-us:#FFA3C8] dark:[--acp-intl:#D9702A] dark:[--acp-bond:#F5DE7E] dark:[--acp-re:#62A9FF] dark:[--acp-x0:#B9A4FF] dark:[--acp-x1:#94A3B8]'
/** `round` lines are dotted: round caps on near-zero dashes, drawn a little heavier so the dots carry */
type Look = { color: string; dash?: string; round?: boolean }
const LOOK: Record<string, Look> = {
  [TOTAL]: { color: 'var(--acp-total)' },
  'U.S. Equity': { color: 'var(--acp-us)', dash: '7 4' },
  'International Equity': { color: 'var(--acp-intl)', dash: '0.1 4.2', round: true },
  'Taxable Bond': { color: 'var(--acp-bond)', dash: '10 3 2 3' },
  'Sector Equity': { color: 'var(--acp-re)', dash: '14 5' },
}
/** For a class the pie has no colour for */
const SPARE: Look[] = [
  { color: 'var(--acp-x0)', dash: '4 3' },
  { color: 'var(--acp-x1)', dash: '2 3' },
]

/** How many markers apart the dates under the chart sit */
const TICK_EVERY: Record<ClassRange, number> = { '1M': 1, '3M': 1, '6M': 1, YTD: 2, '1Y': 2, '3Y': 2, '5Y': 2 }

const asDate = (iso: string) => new Date(`${iso}T12:00:00`)

/** A line's swatch in the key, drawn with its own colour and dash; the total's carries its marker */
function Swatch({ look, total, dim }: { look: Look; total: boolean; dim: boolean }) {
  return (
    <svg aria-hidden width="30" height="10" className={cn('shrink-0 transition-opacity', dim && 'opacity-35')}>
      <line x1="2" y1="5" x2="28" y2="5" stroke={look.color} strokeWidth={total || look.round ? 2.5 : 2} strokeDasharray={look.dash} strokeLinecap={look.round || total ? 'round' : 'butt'} />
      {total && <circle cx="15" cy="5" r="3.5" fill="var(--surface-card)" stroke={look.color} strokeWidth="2" />}
    </svg>
  )
}

/**
 * How each asset class has done over a chosen period, as lines from the period's start, with the whole portfolio drawn
 * bold. Ticking a class in the key shows or hides its line; the summary underneath names the best and lowest classes.
 */
export function AssetClassPerformance() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const reduce = useReducedMotion()
  const election = useElectionsStore((s) => s.investment)
  const [range, setRange] = useState<ClassRange>('1Y')
  const [hidden, setHidden] = useState<string[]>([])
  const narrow = useSyncExternalStore(onNarrowChange, () => window.matchMedia(NARROW).matches, () => false)

  // Every plan's funds, the same money as the Total Balance at the top of the page
  const total = useAccounts().balance
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => byAssetClass(allPlanHoldings(election)), [election, total])
  const byRange = useMemo(
    () => classSeries([{ key: TOTAL, holdings: groups.flatMap((g) => g.holdings) }, ...groups.map((g) => ({ key: g.assetClass, holdings: g.holdings }))]),
    [groups],
  )
  const { rows, marks, stepDays } = byRange[range]
  const markSet = useMemo(() => new Set(marks), [marks])

  const fmt = useMemo(
    () => ({
      signed: new Intl.NumberFormat(lang, { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      plain: new Intl.NumberFormat(lang, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      axis: new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }),
      full: new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', year: 'numeric' }),
      day: new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' }),
      month: new Intl.DateTimeFormat(lang, { month: 'short' }),
      monthYear: new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric' }),
    }),
    [lang],
  )

  const name = (cls: string) => classLabel(t, cls)
  const end = rows[rows.length - 1].values
  const series = [
    { key: TOTAL, label: t('portfolio.perf.total'), look: LOOK[TOTAL] },
    ...groups.map((g, i) => ({ key: g.assetClass, label: name(g.assetClass), look: LOOK[g.assetClass] ?? SPARE[i % SPARE.length] })),
  ]
  const shown = series.filter((s) => !hidden.includes(s.key))
  const toggle = (key: string) => setHidden((h) => (h.includes(key) ? h.filter((x) => x !== key) : [...h, key]))

  // The y scale fits the lines on show; the dates under the chart are every other marker or so, the first one always
  const scale = niceScale(rows.flatMap((r) => shown.map((s) => r.values[s.key])))
  const ticks = useMemo(() => {
    const every = TICK_EVERY[range] * (narrow ? 2 : 1)
    const picked = marks.filter((_, i) => i > 0 && (marks.length - 1 - i) % every === 0)
    // The first day always shows; a date too close after it gives way
    if (picked.length > 1 && (Date.parse(picked[0]) - Date.parse(marks[0])) / 86_400_000 < stepDays * every * 0.6) picked.shift()
    return [marks[0], ...picked]
  }, [marks, stepDays, range, narrow])
  const tickLabel = (iso: string, i: number) => {
    const d = asDate(iso)
    if (range === '1M' || range === '3M') return fmt.day.format(d)
    if (range === '3Y' || range === '5Y') return fmt.monthYear.format(d)
    return i === 0 || i === ticks.length - 1 ? fmt.monthYear.format(d) : fmt.month.format(d)
  }

  // The summary: the whole portfolio's change, then the best and lowest classes over the same period. A class's change has
  // its own wording, since a class name can be plural ("Bonos gravables")
  const change = (v: number, of: 'total' | 'class' = 'total') => {
    const pre = of === 'class' ? 'portfolio.perf.class_' : 'portfolio.perf.'
    return v > 0 ? t(`${pre}grew`, { pct: fmt.plain.format(v / 100) }) : v < 0 ? t(`${pre}fell`, { pct: fmt.plain.format(-v / 100) }) : t(`${pre}flat`)
  }
  const ranked = [...groups].sort((a, b) => end[b.assetClass] - end[a.assetClass])
  const best = ranked[0]
  const lowest = ranked[ranked.length - 1]
  const strong = <strong className="font-semibold text-slate-900 dark:text-white" />

  return (
    <CenterCard className={cn('h-full', LINE_VARS)}>
      <InvHeader title={t('portfolio.perf.title')} sub={t('portfolio.perf.subtitle', { date: marketAsOfLabel(lang) })} />

      {/* Phones share the track's width among the periods so all seven fit; wider screens keep them left, at their own width */}
      <Segmented options={CLASS_RANGES.map((key) => ({ key, label: key }))} value={range} onChange={setRange} label={t('portfolio.perf.period')} fill />

      {shown.length === 0 ? (
        <p className="mt-5 flex h-[260px] items-center justify-center rounded-xl border border-dashed border-slate-200 px-6 text-center text-sm text-slate-500 lg:h-[300px] dark:border-white/10 dark:text-slate-400">
          {t('portfolio.perf.none')}
        </p>
      ) : (
        <div aria-hidden className="mt-5 flex">
          {/* The axis titles sit outside the plot, so they follow the theme and never crowd the ticks */}
          <span className="flex w-5 shrink-0 items-center justify-center">
            <span className="whitespace-nowrap text-[12px] font-medium text-slate-500 [writing-mode:vertical-rl] rotate-180 dark:text-slate-400">{t('portfolio.perf.y_axis')}</span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="h-[260px] w-full lg:h-[300px]">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 900, height: 300 }}>
                <LineChart data={rows} margin={{ top: 8, right: 10, bottom: 0, left: 0 }} accessibilityLayer={false}>
                  <CartesianGrid stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="date"
                    ticks={ticks}
                    interval={0}
                    axisLine={false}
                    tickLine={false}
                    height={26}
                    tick={({ x, y, payload, index }) => (
                      <text x={Number(x)} y={Number(y) + 12} fill={TICK_FILL} fontSize={11} textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}>
                        {tickLabel(String(payload.value), index)}
                      </text>
                    )}
                  />
                  <YAxis
                    domain={scale.domain}
                    ticks={scale.ticks}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tick={{ fontSize: 11, fill: TICK_FILL }}
                    tickFormatter={(v: number) => fmt.axis.format(v / 100)}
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
                        <div className="min-w-[200px] rounded-xl bg-surface-card px-3 py-2.5 text-[12px] ring-1 ring-slate-200 dark:ring-white/15">
                          <p className="mb-1.5 font-medium text-slate-500 dark:text-slate-400">{fmt.full.format(asDate(row.date))}</p>
                          {shown.map((s) => (
                            <p key={s.key} className="flex items-center justify-between gap-4 py-0.5">
                              <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                <Swatch look={s.look} total={false} dim={false} />
                                {s.label}
                              </span>
                              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{fmt.signed.format(row.values[s.key] / 100)}</span>
                            </p>
                          ))}
                        </div>
                      )
                    }}
                  />
                  {/* Classes first, the total last so it draws on top */}
                  {[...shown].reverse().map((s) => (
                    <Line
                      key={s.key}
                      type="monotone"
                      dataKey={(r: (typeof rows)[number]) => r.values[s.key]}
                      name={s.label}
                      stroke={s.look.color}
                      strokeWidth={s.key === TOTAL || s.look.round ? 2.5 : 2}
                      strokeDasharray={s.look.dash}
                      strokeLinecap={s.look.round ? 'round' : 'butt'}
                      dot={
                        s.key === TOTAL
                          ? (p: { cx?: number; cy?: number; index?: number; payload?: { date: string } }) =>
                              p.payload && markSet.has(p.payload.date) ? (
                                <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill="var(--surface-card)" stroke={s.look.color} strokeWidth={2} />
                              ) : (
                                <g key={p.index} />
                              )
                          : false
                      }
                      activeDot={{ r: 4, fill: s.look.color, stroke: 'var(--surface-card)', strokeWidth: 2 }}
                      isAnimationActive={!reduce}
                      animationDuration={600}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-1 text-center text-[12px] font-medium text-slate-500 dark:text-slate-400">{t('portfolio.perf.x_axis')}</p>
          </div>
        </div>
      )}

      {/* The key: tick a line to show or hide it; each line's change over the period sits beside its name */}
      <fieldset className="mt-5 grid grid-cols-1 gap-x-8 gap-y-1 border-t border-slate-900/[0.08] pt-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10">
        <legend className="sr-only">{t('portfolio.perf.series')}</legend>
        {series.map((s) => {
          const on = !hidden.includes(s.key)
          return (
            <label key={s.key} className="flex min-h-10 min-w-0 cursor-pointer items-center gap-3 text-[14px]">
              <input type="checkbox" checked={on} onChange={() => toggle(s.key)} className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded accent-blue-600 dark:[color-scheme:dark]" />
              <Swatch look={s.look} total={s.key === TOTAL} dim={!on} />
              <span className={cn('min-w-0 flex-1 font-medium leading-snug', on ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400')}>{s.label}</span>
              <span className={cn('shrink-0 tabular-nums', on ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500')}>{fmt.signed.format(end[s.key] / 100)}</span>
            </label>
          )
        })}
      </fieldset>

      {/* The period in words: the portfolio's change, then the best and lowest classes */}
      <section aria-labelledby="acp-summary" className="relative mt-5 overflow-hidden rounded-xl bg-slate-50/70 py-4 pl-6 pr-5 ring-1 ring-slate-200/70 dark:bg-white/[0.03] dark:ring-white/10">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-blue-600 dark:bg-blue-400" />
        <h3 id="acp-summary" className="text-[16px] font-semibold text-slate-900 dark:text-white">
          {t('portfolio.perf.summary_title')}
        </h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-slate-700 dark:text-slate-200">
          <Trans i18nKey="portfolio.perf.summary_lead" values={{ when: t(`portfolio.perf.when_${range}`), change: change(end[TOTAL]) }} components={{ b: strong }} />
        </p>
        {groups.length > 1 && (
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-slate-700 marker:text-slate-400 dark:text-slate-200">
            <li>
              <Trans i18nKey="portfolio.perf.summary_best" values={{ name: name(best.assetClass), change: change(end[best.assetClass], 'class') }} components={{ b: strong }} />
            </li>
            <li>
              <Trans i18nKey="portfolio.perf.summary_lowest" values={{ name: name(lowest.assetClass), change: change(end[lowest.assetClass], 'class') }} components={{ b: strong }} />
            </li>
          </ul>
        )}
      </section>

      {/* Screen readers get the lines as a table */}
      {/* sr-only sits on a wrapper: a table ignores its 1px height and would stretch the page */}
      <div className="sr-only">
        <table>
        <caption>{t('portfolio.perf.title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('investments.performance_date')}</th>
            {shown.map((s) => (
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
              {shown.map((s) => (
                <td key={s.key}>{fmt.signed.format(r.values[s.key] / 100)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </CenterCard>
  )
}

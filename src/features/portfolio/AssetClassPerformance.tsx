import { useMemo, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { PERIODS, allPlanHoldings, byAssetClass, weightedReturn, type Period } from './portfolioData'
import { useAccounts } from './usePlanAccount'
import { BarChart3 } from 'lucide-react'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { smallChip } from '@/features/investments/invStyles'

const TOTAL = 'total'
/** Phones: five long class names can't sit under five bars, so the names stay in the list under the chart */
const NARROW = '(max-width: 639px)'
const onNarrowChange = (cb: () => void) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/**
 * A bar's name under the bar, split across two lines ("International" over "Equity"), so five names fit side by side
 * in a half-width card without running into each other
 */
function TwoLineTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const words = String(payload?.value ?? '').split(' ')
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : words
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={12} fill="var(--text-secondary, #6b7280)">
      {lines.map((line, i) => (
        <tspan key={line} x={x} dy={i === 0 ? 12 : 14}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

/** Return by asset class for a chosen period, with show/hide checkboxes. Sample data. */
export function AssetClassPerformance() {
  const { t } = useTranslation()
  const election = useElectionsStore((s) => s.investment)
  const [period, setPeriod] = useState<Period>('YTD')
  const narrow = useSyncExternalStore(onNarrowChange, () => window.matchMedia(NARROW).matches, () => false)

  // Every plan's funds, the same money as the Total Balance at the top of the page
  const total = useAccounts().balance
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => byAssetClass(allPlanHoldings(election)), [election, total])
  const allHoldingsList = useMemo(() => groups.flatMap((g) => g.holdings), [groups])
  const [hidden, setHidden] = useState<string[]>([])

  const series = useMemo(
    () => [
      { key: TOTAL, label: t('portfolio.perf.total'), value: weightedReturn(allHoldingsList, period) },
      ...groups.map((g) => ({ key: g.assetClass, label: g.assetClass, value: weightedReturn(g.holdings, period) })),
    ],
    [groups, allHoldingsList, period, t],
  )
  const shown = series.filter((s) => !hidden.includes(s.key))
  const colors = ['#2563eb', '#16a34a', '#7c3aed', '#d97706', '#0891b2']

  return (
    <CenterCard className="h-full">
      <CenterCardHeader
        Icon={BarChart3}
        title={t('portfolio.perf.title')}
        right={
          <div role="radiogroup" aria-label={t('portfolio.perf.period')} className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={period === p} onClick={() => setPeriod(p)} className={smallChip(period === p)}>
                {p}
              </button>
            ))}
          </div>
        }
      />

      <fieldset className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
        <legend className="sr-only">{t('portfolio.perf.series')}</legend>
        {series.map((s, i) => (
          <label key={s.key} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={!hidden.includes(s.key)} onChange={() => setHidden((h) => (h.includes(s.key) ? h.filter((x) => x !== s.key) : [...h, s.key]))} className="h-4 w-4 rounded accent-blue-600" />
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colors[i % colors.length] }} aria-hidden />
            {s.label}
          </label>
        ))}
      </fieldset>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">{t('portfolio.perf.none')}</p>
      ) : (
        <div className="h-64 w-full" role="img" aria-label={t('portfolio.perf.chart_label', { period })}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 260 }}>
            <BarChart data={shown} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-default, #e5e7eb)" />
              <XAxis dataKey="label" tick={narrow ? false : <TwoLineTick />} height={narrow ? 8 : 38} tickLine={false} axisLine={false} interval={0} />
              <YAxis tickFormatter={(v: number) => `${v.toFixed(0)}%`} tick={{ fontSize: 12, fill: 'var(--text-secondary, #6b7280)' }} tickLine={false} axisLine={false} width={44} />
              <Tooltip formatter={(v) => [`${Number(v).toFixed(2)}%`, t('portfolio.perf.return')]} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={72}>
                {shown.map((s) => (
                  <Cell key={s.key} fill={colors[series.findIndex((x) => x.key === s.key) % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {shown.map((s) => (
          <div key={s.key} className="flex justify-between border-b border-slate-900/[0.07] py-1.5 dark:border-white/10">
            <dt className="text-slate-600 dark:text-slate-300">{s.label}</dt>
            <dd className="font-semibold tabular-nums text-[#0B1533] dark:text-white">{s.value.toFixed(2)}%</dd>
          </div>
        ))}
      </dl>
    </CenterCard>
  )
}

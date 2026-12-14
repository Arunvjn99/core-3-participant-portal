import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, ReferenceLine } from 'recharts'
import { Target, TrendingUp } from 'lucide-react'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { SECTION_SUB, smallChip } from '../invStyles'
import { getAppDateLocale } from '@/lib/dateLocale'
import { readinessBandOf } from '@/features/retirement/readinessBands'
import { useRetirementProjection, type ProjectionChange } from '@/features/retirement/useRetirementProjection'

type ScenarioKey = 'base' | 'down' | 'up' | 'contrib'
const TABS: ScenarioKey[] = ['base', 'down', 'up', 'contrib']
const COLORS: Record<ScenarioKey, string> = {
  base: 'var(--chart-blue)',
  down: 'var(--chart-red)',
  up: 'var(--chart-green)',
  contrib: 'var(--brand-purple-light)',
}
const TAB_KEY: Record<ScenarioKey, string> = {
  base: 'investments.retirement_scenario_base',
  down: 'investments.retirement_scenario_down',
  up: 'investments.retirement_scenario_up',
  contrib: 'investments.retirement_scenario_contrib',
}


function ReadinessRing({ score, color }: { score: number; color: string }) {
  const circumference = 2 * Math.PI * 40
  const strokeDashoffset = circumference - (score / 100) * circumference

  return (
    <div className="relative">
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r="40" fill="none" stroke="var(--border-light)" strokeWidth="7" />
        <circle
          cx="48"
          cy="48"
          r="40"
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 48 48)"
          style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.3s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl text-gray-900 dark:text-white" style={{ fontWeight: 700 }}>
          {score}
        </span>
        <span className="text-[10px] text-gray-500 dark:text-gray-400">/ 100</span>
      </div>
    </div>
  )
}

/**
 * What the participant's plan means for retirement, from the same projection as the dashboard's readiness card
 * (useRetirementProjection): today's Total Balance, what they save, their mix and auto-increase. The base case is
 * the dashboard's score and balance; the other tabs change one thing: the market falls or rises 10% today, or they
 * save 2% more.
 */
function RetirementPlanning() {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const [active, setActive] = useState<ScenarioKey>('base')
  const p = useRetirementProjection()
  const rate = p.data.contributionPercent
  const retireAge = p.personalization.retirementAge
  const changes: Record<ScenarioKey, ProjectionChange> = {
    base: {},
    down: { startingBalance: p.base.startingBalance * 0.9 },
    up: { startingBalance: p.base.startingBalance * 1.1 },
    contrib: { ratePercent: rate + 2 },
  }
  const result = p.outcome(changes[active])
  const color = COLORS[active]
  const data = p.path(changes[active]).map((pt) => ({ age: pt.age, projected: Math.round(pt.balance / 1000) }))
  const meetsGoal = result.income.total >= result.income.goal
  const money = (v: number) => `$${Math.round(v).toLocaleString(locale)}`
  // Millions with two decimals, as enrollment shows the projected balance
  const compact = (v: number) => (v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : `$${Math.round(v / 1_000).toLocaleString(locale)}K`)

  // The same bands as the dashboard: above 70 on track, 50 to 70 needs attention, under 50 off track
  const band = readinessBandOf(result.score)
  const scoreLabel =
    band === 'good'
      ? { text: t('investments.retirement_score_on_track'), bg: 'bg-emerald-50 dark:bg-emerald-500/15', color: 'text-emerald-700 dark:text-emerald-200' }
      : band === 'fair'
        ? { text: t('investments.retirement_score_attention'), bg: 'bg-amber-50 dark:bg-amber-500/15', color: 'text-amber-800 dark:text-amber-200' }
        : { text: t('investments.retirement_score_off'), bg: 'bg-red-50 dark:bg-red-500/15', color: 'text-red-700 dark:text-red-200' }
  const desc =
    active === 'base'
      ? t('investments.retirement_desc_base', { rate })
      : active === 'contrib'
        ? t('investments.retirement_desc_contrib', { from: rate, to: rate + 2 })
        : t(`investments.retirement_desc_${active}`)

  return (
    <CenterCard className="h-full">
      <div>
        <CenterCardHeader Icon={Target} title={t('investments.retirement_title')} />
        <p className={SECTION_SUB}>{t('investments.retirement_subtitle_long', { age: retireAge })}</p>

        {/* Three figures side by side with hairlines between, no boxes inside the card */}
        <div className="mb-5 grid grid-cols-1 divide-y divide-slate-900/[0.08] border-y border-slate-900/[0.08] sm:grid-cols-[1.25fr_1fr_1fr] sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:border-white/10">
          <div className="flex items-center gap-3.5 py-4 sm:pr-5">
            <ReadinessRing score={result.score} color={color} />
            <div className="min-w-0">
              <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400" style={{ fontWeight: 500 }}>
                {t('investments.retirement_readiness')}
              </p>
              <span
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ${scoreLabel.bg} ${scoreLabel.color}`}
                style={{ fontWeight: 500 }}
              >
                <TrendingUp className="h-3 w-3" />
                {scoreLabel.text}
              </span>
            </div>
          </div>

          <div className="py-4 sm:px-5">
            <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400" style={{ fontWeight: 500 }}>
              {t('investments.retirement_projected', { age: retireAge })}
            </p>
            <p className="text-2xl tracking-tight text-gray-900 dark:text-white" style={{ fontWeight: 600 }}>
              {compact(result.balance)}
            </p>
            <span
              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] ${
                meetsGoal ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
              }`}
              style={{ fontWeight: 500 }}
            >
              {meetsGoal ? t('investments.retirement_meets_goal') : t('investments.retirement_below_goal')}
            </span>
          </div>

          <div className="py-4 sm:pl-5">
            <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400" style={{ fontWeight: 500 }}>
              {t('investments.retirement_monthly')}
            </p>
            <div className="flex items-baseline gap-1">
              <p className="text-2xl tracking-tight text-gray-900 dark:text-white" style={{ fontWeight: 600 }}>
                {money(result.income.total / 12)}
              </p>
              <span className="text-xs text-gray-400 dark:text-gray-500">{t('investments.retirement_per_mo')}</span>
            </div>
            <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">{t('investments.retirement_withdrawal_note')}</p>
          </div>
        </div>

        <div role="radiogroup" aria-label={t('investments.retirement_title')} className="mb-5 flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button key={tab} type="button" role="radio" aria-checked={active === tab} onClick={() => setActive(tab)} className={smallChip(active === tab)}>
              {t(TAB_KEY[tab])}
            </button>
          ))}
        </div>

        <div style={{ width: '100%', height: 220, minHeight: 220, minWidth: 0 }}>
          <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 600, height: 220 }}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id={`retireGrad-${active}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="age"
                tick={{ fontSize: 11, fill: '#9ca3af' }} // --text-muted (Recharts requires literal)
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}`}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#9ca3af' }} // --text-muted (Recharts requires literal)
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `$${v}k`}
              />
              <ReferenceLine
                y={Math.round(p.goalBalance / 1000)}
                stroke="#d1d5db" // --chart-grid light variant (Recharts requires literal)
                strokeDasharray="6 4"
                label={{
                  value: t('investments.retirement_chart_goal', { amount: compact(p.goalBalance) }),
                  position: 'insideTopRight',
                  fill: '#9ca3af', // --text-muted (Recharts requires literal)
                  fontSize: 10,
                }}
              />
              <Area
                key="area-projected"
                type="monotone"
                dataKey="projected"
                stroke={color}
                strokeWidth={2.5}
                fill={`url(#retireGrad-${active})`}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, fill: '#fff' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex items-center gap-5 border-t border-gray-100 pt-3 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <div className="h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">{t('investments.retirement_legend_projected')}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 border-t border-dashed border-gray-300 dark:border-gray-600" />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">{t('investments.retirement_legend_goal')}</span>
          </div>
          <p className="ml-auto hidden text-[11px] text-gray-400 dark:text-gray-500 sm:block">{desc}</p>
        </div>
      </div>
    </CenterCard>
  )
}

export default RetirementPlanning

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { MatchBreakdown } from '../../agent/planConfig'
import { ProjectionChart } from './ui'

/** How often the amounts are shown; every figure on the page follows this */
type Period = 'paycheck' | 'month' | 'year'

export interface WebSummarySource {
  key: string
  label: string
  /** Percent of pay */
  pct: number
  /** What goes into this source in a year, once the IRS limits apply */
  yearly: number
  /** Tailwind background class for its bar segment */
  bar: string
}
export interface WebSummaryFund {
  ticker: string
  name: string
  assetClass: string
  pct: number
  color: string
}
/** One contribution source and the funds it is invested in */
export interface WebSummaryFundGroup {
  key: string
  label: string
  /** Tailwind background class for the source's dot */
  bar: string
  /** What goes into this source in a year */
  yearly: number
  funds: WebSummaryFund[]
}

export interface WebSummaryProps {
  money: (v: number) => string
  compact: (v: number) => string
  salary: number
  /** Paychecks a year */
  periods: number
  /** Total contribution, percent of pay */
  total: number
  sources: WebSummarySource[]
  /** The year's savings and employer match under the plan's formula and the US rules for 401(k) plans */
  rules: MatchBreakdown
  /** The most of pay the plan matches, percent */
  cap: number
  matchIntro: string
  /** The plan, under the page title */
  planName: string
  planType: string
  /** The chart's balance axis: round values and how they're written, and the age half way to retirement */
  yTicks: number[]
  tickLabel: (v: number) => string
  midAge: number
  /** How the plan pays the match: a year-end true-up, and years of service until it is fully yours (0 = right away) */
  trueUp: boolean
  vestingYears: number
  /**
   * Auto-increase: the raise each time and the rate it stops at (percent), when it happens in words ("each plan year"),
   * which savings each raise goes to, and every raise to come with its date, new total rate and a year's savings
   */
  auto: {
    enabled: boolean
    raiseBy: number
    stopAt: number
    when: string
    /** The same as a short label ("Each plan year") */
    whenLabel: string
    goesTo: 'pre' | 'roth' | 'both'
    steps: { date: string; rate: number; yearly: number }[]
  }
  fundGroups: WebSummaryFundGroup[]
  investLabel: string
  growthPct: number
  series: number[]
  age: number
  retireAge: number
  projected: number
  yMax: number
}

const CARD = 'rounded-[18px] bg-surface-card p-4 ring-1 ring-slate-200/70 sm:p-5 dark:ring-white/10'
const CARD_TITLE = 'text-[15px] font-bold text-text-primary'
const KPI_LABEL = 'text-[12px] font-medium text-text-secondary'
const KPI_VALUE = 'whitespace-nowrap text-[22px] font-bold leading-none tracking-tight tabular-nums text-text-primary sm:text-[26px]'
const KPI_SUB = 'mt-2 text-[12px] leading-snug text-text-secondary'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900'

/**
 * The full summary as an interactive page that fits on one screen: four key figures, how the balance grows beside where
 * the money is invested, and the plan's details in one grid. It is the same plan as the printable form. Every amount
 * follows one switch (per paycheck, month or year); the chart, the funds and the contribution bar open up on hover,
 * focus or tap.
 */
export function WebSummary(p: WebSummaryProps) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('month')
  /** With monthly paychecks, per paycheck and per month are the same figure, so only one is offered */
  const periodsShown: Period[] = p.periods === 12 ? ['month', 'year'] : ['paycheck', 'month', 'year']
  const [activeFlow, setActiveFlow] = useState<string | null>(null)
  const [activeFund, setActiveFund] = useState<string | null>(null)

  const per = period === 'paycheck' ? p.periods : period === 'month' ? 12 : 1
  const ofYear = (v: number) => v / per
  const periodWord = t(`enrollment.core.web.per_${period}`)
  /** The same words inside a sentence, where they aren't a label */
  const periodInText = periodWord.toLocaleLowerCase()
  /** Inside a title the period's leading "Per" is a minor word, so it drops to lower case ("You Get per Month") */
  const periodInTitle = periodWord.replace(/^Per /, 'per ').replace(/^Por /, 'por ')
  const { rules } = p
  // What you put in and what your employer adds, once the IRS limits apply
  const yearlyYou = rules.deferrals + rules.afterTax
  const match = rules.match
  const fullMatch = rules.fullMatch
  const yearlyIn = yearlyYou + match

  // What you save: each source of your own pay. The employer's match has its own card and KPI, so it isn't repeated here
  const flow = [
    ...p.sources.filter((src) => src.pct > 0).map((src) => ({ key: src.key, label: src.label, amount: src.yearly, note: t('enrollment.core.web.pct_of_pay', { pct: src.pct }), bar: src.bar })),
  ]
  const funds = p.fundGroups.flatMap((g) => g.funds).filter((f, i, all) => all.findIndex((x) => x.ticker === f.ticker) === i)
  const matchedRate = rules.matchedPercent
  /** An IRS limit is only mentioned when it changes this person's numbers; otherwise the match speaks for itself */
  const money = p.money
  const limitNotes = [
    ...(rules.payCapped ? [t('enrollment.core.web.rule_pay_capped', { limit: money(rules.limits.compensation), year: rules.year })] : []),
    ...(rules.deferralCapped ? [t('enrollment.core.web.rule_savings_capped', { limit: money(rules.deferralLimit), year: rules.year })] : []),
    ...(rules.afterTaxCapped ? [t('enrollment.core.web.rule_total', { limit: money(rules.limits.annualAdditions), year: rules.year })] : []),
  ]
  const steps = p.auto.steps
  const autoOn = p.auto.enabled && steps.length > 0
  /** How the match is paid, in a few plain facts (no sums) */
  const matchFacts = [
    { label: t('enrollment.core.web.match_f_savings'), value: t('enrollment.core.web.match_f_savings_v') },
    { label: t('enrollment.core.web.match_f_when'), value: t(p.trueUp ? 'enrollment.core.web.match_f_when_trueup' : 'enrollment.core.web.match_f_when_v') },
    { label: t('enrollment.core.web.match_f_vest'), value: p.vestingYears > 0 ? t('enrollment.core.web.match_f_vest_years', { count: p.vestingYears }) : t('enrollment.core.web.match_f_vest_now') },
    { label: t('enrollment.core.web.match_f_limit'), value: t('enrollment.core.web.match_f_limit_v', { limit: p.money(rules.deferralLimit), year: rules.year }) },
  ]
  /** Each fund's share of everything you put in, across all sources */
  const groupsTotal = p.fundGroups.reduce((sum, g) => sum + g.yearly, 0)
  const fundShare = (ticker: string) =>
    groupsTotal > 0 ? Math.round((p.fundGroups.reduce((sum, g) => sum + (g.yearly * (g.funds.find((f) => f.ticker === ticker)?.pct ?? 0)) / 100, 0) / groupsTotal) * 100) : 0
  const fullyMatched = match >= fullMatch
  /** Everything going in: each source of your pay, then the employer's match, each with its share of pay */
  const parts: { key: string; label: string; amount: number; value: string; note: string; bar: string; tone?: string }[] = [
    ...flow.map((f) => ({ ...f, value: money(ofYear(f.amount)) })),
    {
      key: 'employer',
      label: t('enrollment.core.web.match_title'),
      amount: match,
      value: `+${money(ofYear(match))}`,
      note: t('enrollment.core.web.pct_of_pay', { pct: p.salary > 0 ? Math.round((match / p.salary) * 1000) / 10 : 0 }),
      bar: 'bg-emerald-500',
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
  ]

  const lastStep = steps[steps.length - 1]
  const shares = funds.map((f) => ({ ...f, share: fundShare(f.ticker) }))
  const picked = shares.find((f) => f.ticker === activeFund)
  /** What each source puts in, or, with a fund picked, how much of each source's savings goes to that fund */
  const bySource = p.fundGroups
    .map((g) => `${g.label} ${picked ? `${g.funds.find((f) => f.ticker === picked.ticker)?.pct ?? 0}%` : money(ofYear(g.yearly))}`)
    .join(' · ')
  const hover = (key: string) => ({
    onMouseEnter: () => setActiveFlow(key),
    onMouseLeave: () => setActiveFlow(null),
  })

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-3">
      {/* Title and plan, with one switch for every amount on the page */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[20px] font-bold leading-tight tracking-tight text-text-primary">{t('enrollment.core.web.title')}</h2>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            <span className="font-semibold text-text-primary">{p.planName}</span>
            {` · ${p.planType}`}
          </p>
        </div>
        <div role="group" aria-label={t('enrollment.core.web.period_label')} className="inline-flex rounded-full bg-slate-100 p-1 dark:bg-white/[0.08]">
          {periodsShown.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
              className={cn('h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors', FOCUS, period === k ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')}
            >
              {t(`enrollment.core.web.tab_${k}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Four key figures: what goes in, the match, the savings rate and where it leads */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={cn(CARD, 'bg-[linear-gradient(135deg,#EFF5FF_0%,rgba(239,245,255,0)_70%)] dark:bg-[linear-gradient(135deg,rgba(37,99,235,0.16)_0%,rgba(37,99,235,0)_70%)]')}>
          <dt className={KPI_LABEL}>{t('enrollment.core.web.kpi_total')}</dt>
          <dd className="mt-2">
            <span className={KPI_VALUE}>{money(ofYear(yearlyIn))}</span>
            <span className="ml-1.5 inline-block text-[12px] text-text-secondary">{periodInText}</span>
            {/* One bar for everything going in: your sources in blues, the match in green. The details below name each part */}
            <span className="mt-3 flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" aria-hidden>
              {parts.map((s) => (
                <span
                  key={s.key}
                  {...hover(s.key)}
                  className={cn('h-full transition-opacity', s.bar, activeFlow && activeFlow !== s.key && 'opacity-30')}
                  style={{ width: `${(s.amount / (yearlyIn || 1)) * 100}%`, minWidth: s.amount > 0 ? 6 : 0 }}
                />
              ))}
            </span>
            <span className={cn(KPI_SUB, 'block')}>{t('enrollment.core.web.glance_split', { you: money(ofYear(yearlyYou)), employer: money(ofYear(match)) })}</span>
          </dd>
        </div>

        <div className={CARD}>
          <dt className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className={KPI_LABEL}>{t('enrollment.core.web.match_title')}</span>
            <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', fullyMatched ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200')}>
              {fullyMatched ? t('enrollment.core.m_match_full') : t('enrollment.core.m_match_gap', { amount: `${money((fullMatch - match) / 12)}${t('enrollment.core.unit_month')}` })}
            </span>
          </dt>
          <dd className="mt-2">
            <span className={cn(KPI_VALUE, 'text-emerald-600 dark:text-emerald-400')}>{`+${money(ofYear(match))}`}</span>
            <span className="ml-1.5 text-[12px] text-text-secondary">{periodInText}</span>
            <span
              className="mt-3 block h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={p.cap}
              aria-valuenow={matchedRate}
              aria-label={t('enrollment.core.web.match_meter', { rate: matchedRate, cap: p.cap })}
            >
              <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (matchedRate / p.cap) * 100)}%` }} />
            </span>
            <span className={cn(KPI_SUB, 'block')}>{t('enrollment.core.web.match_meter', { rate: matchedRate, cap: p.cap })}</span>
          </dd>
        </div>

        <div className={CARD}>
          <dt className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className={KPI_LABEL}>{t('enrollment.core.web.kpi_rate')}</span>
            <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', autoOn ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300')}>
              {t(autoOn ? 'enrollment.core.web.kpi_auto_on' : 'enrollment.core.web.kpi_auto_off')}
            </span>
          </dt>
          <dd className="mt-2">
            <span className={KPI_VALUE}>{autoOn ? `${p.total}% → ${lastStep.rate}%` : `${p.total}%`}</span>
            {/* Each raise to come as a step, the rate today in gray */}
            {autoOn && (
              <span className="mt-3 flex h-2 items-end gap-[2px]" aria-hidden>
                {[{ date: t('enrollment.core.web.auto_today'), rate: p.total }, ...steps].map((row, i) => (
                  <span key={row.date} title={`${row.date}: ${row.rate}%`} className={cn('h-full flex-1 rounded-full', i === 0 ? 'bg-slate-300 dark:bg-white/25' : 'bg-[#2563EB] dark:bg-blue-400')} style={{ opacity: i === 0 ? 1 : 0.45 + (0.55 * i) / steps.length }} />
                ))}
              </span>
            )}
            <span className={cn(KPI_SUB, 'block')}>
              {autoOn ? t('enrollment.core.web.kpi_rate_sub', { by: p.auto.raiseBy, when: p.auto.when, date: steps[0].date }) : t('enrollment.core.web.auto_off')}
            </span>
          </dd>
        </div>

        <div className={CARD}>
          <dt className={KPI_LABEL}>{t('enrollment.core.web.kpi_proj', { age: p.retireAge })}</dt>
          <dd className="mt-2">
            <span className={KPI_VALUE}>{p.compact(p.projected)}</span>
            <span className={cn(KPI_SUB, 'mt-5 block')}>{t('enrollment.core.web.kpi_proj_note', { rate: p.growthPct })}</span>
          </dd>
        </div>
      </dl>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* How it grows: the balance by age, every year to explore */}
        <section className={cn(CARD, 'min-w-0')} aria-labelledby="web-grow">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 id="web-grow" className={CARD_TITLE}>{t('enrollment.core.web.grow_title')}</h3>
            <p className="text-[12px] text-text-secondary">{t('enrollment.core.web.grow_sub')}</p>
          </div>
          <div className="mt-2 flex gap-1">
            <span className="flex w-4 shrink-0 items-center justify-center pb-6" aria-hidden>
              <span className="-rotate-90 whitespace-nowrap text-[11px] font-medium text-text-secondary">{t('enrollment.core.web.axis_balance')}</span>
            </span>
            <div className="min-w-0 flex-1">
              <div className="relative h-[132px] pl-11">
                {p.yTicks.map((v) => (
                  <div key={v} className="pointer-events-none absolute inset-x-0" style={{ top: `${(1 - v / p.yMax) * 100}%` }} aria-hidden>
                    <span className="absolute left-0 w-9 -translate-y-1/2 text-right text-[11px] leading-none tabular-nums text-text-secondary">{p.tickLabel(v)}</span>
                    <span className={cn('absolute left-11 right-0 border-t', v === 0 ? 'border-slate-300 dark:border-white/20' : 'border-dashed border-slate-200 dark:border-white/10')} />
                  </div>
                ))}
                <div className="relative h-full [&_svg]:!h-full">
                  <ProjectionChart
                    points={p.series}
                    startAge={p.age}
                    height={132}
                    yMax={p.yMax}
                    format={p.compact}
                    label={t('enrollment.core.chart_label')}
                    pointLabel={(a, value) => t('enrollment.core.chart_point', { age: a, value })}
                  />
                </div>
              </div>
              <div className="mt-2 flex justify-between pl-11 text-[11px] tabular-nums text-text-secondary" aria-hidden>
                <span>{t('enrollment.core.today', { age: p.age })}</span>
                <span>{t('enrollment.core.at_age', { age: p.midAge })}</span>
                <span>{t('enrollment.core.at_age', { age: p.retireAge })}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Where it's invested: each fund's share of everything you put in, as a donut with its legend */}
        <section className={cn(CARD, 'min-w-0')} aria-labelledby="web-funds">
          <h3 id="web-funds" className={CARD_TITLE}>{t('enrollment.core.sheet_invest')}</h3>
          <p className="text-[12px] text-text-secondary">{p.investLabel}</p>
          <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
            <Donut funds={shares} active={activeFund} onActive={setActiveFund} center={picked ? `${picked.share}%` : String(shares.length)} centerSub={picked ? picked.ticker : t('enrollment.core.web.funds_count', { count: shares.length })} />
            <ul className="w-full min-w-0 flex-1 space-y-0.5">
              {shares.map((f) => (
                <li key={f.ticker}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveFund(f.ticker)}
                    onMouseLeave={() => setActiveFund(null)}
                    onFocus={() => setActiveFund(f.ticker)}
                    onBlur={() => setActiveFund(null)}
                    aria-label={`${f.name}, ${f.ticker}${f.assetClass ? `, ${f.assetClass}` : ''}: ${t('enrollment.core.web.share', { pct: f.share })}`}
                    className={cn('flex w-full items-center gap-2 rounded-lg px-1.5 py-[3px] text-left text-[12.5px] transition-colors', FOCUS, activeFund === f.ticker && 'bg-slate-100 dark:bg-white/[0.06]', activeFund && activeFund !== f.ticker && 'opacity-50')}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: f.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium text-text-primary">{f.name}</span>
                    <span className="font-semibold tabular-nums text-text-primary">{`${f.share}%`}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {/* What each source puts in, or with a fund picked, how much of each source goes to it */}
          <p className="mt-3 border-t border-slate-200/80 pt-2.5 text-[12px] leading-snug text-text-secondary dark:border-white/10" aria-live="polite">
            <span className="font-semibold text-text-primary">{picked ? t('enrollment.core.web.fund_by_source', { name: picked.name }) : t('enrollment.core.web.fund_in', { period: periodInTitle })}</span>
            {` ${bySource}`}
          </p>
        </section>
      </div>

      {/* The plan's details in one grid: each part going in, then how the match is paid */}
      <section className={CARD} aria-labelledby="web-details">
        <h3 id="web-details" className="sr-only">{t('enrollment.core.web.details_title')}</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 lg:grid-cols-4">
          {parts.map((s) => (
            <div
              key={s.key}
              {...hover(s.key)}
              className={cn('min-w-0 rounded-lg transition-opacity', activeFlow && activeFlow !== s.key && 'opacity-50')}
            >
              <dt className="flex items-center gap-1.5 text-[12px] font-medium text-text-secondary">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', s.bar)} aria-hidden />
                {s.label}
              </dt>
              <dd className="mt-0.5 text-[13px] text-text-secondary">
                <span className={cn('text-[15px] font-bold tabular-nums text-text-primary', s.tone)}>{s.value}</span>
                {` · ${s.note}`}
              </dd>
            </div>
          ))}
          {matchFacts.map((f) => (
            <div key={f.label} className="min-w-0 border-t border-slate-200/80 pt-2.5 dark:border-white/10">
              <dt className="text-[12px] font-medium text-text-secondary">{f.label}</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-text-primary">{f.value}</dd>
            </div>
          ))}
        </dl>
        {/* Where each raise goes and what it means for the match, and any IRS limit that changes these numbers */}
        <ul className="mt-2.5 space-y-1 text-[12px] leading-snug text-text-secondary">
          {autoOn && <li>{`${t(`enrollment.core.web.auto_goes_${p.auto.goesTo}`)} ${fullyMatched ? t('enrollment.core.web.auto_match_full', { cap: p.cap }) : t('enrollment.core.web.auto_match_grows', { cap: p.cap })}`}</li>}
          {limitNotes.map((line) => (
            <li key={line} className="flex gap-1.5">
              <Info className="mt-px h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/**
 * Each fund's share as a ring: thin segments with a 2px gap between them. Hovering a segment picks its fund, the
 * same as its row in the legend beside it, and the middle says what's picked.
 */
function Donut({
  funds,
  active,
  onActive,
  center,
  centerSub,
}: {
  funds: { ticker: string; color: string; share: number }[]
  active: string | null
  onActive: (ticker: string | null) => void
  center: string
  centerSub: string
}) {
  const R = 46
  const C = 2 * Math.PI * R
  const total = funds.reduce((sum, f) => sum + f.share, 0) || 1
  const gap = funds.length > 1 ? 2.5 : 0
  /** Each segment's length and where it starts along the ring */
  const segs = funds.map((f, i) => ({ ...f, len: (f.share / total) * C, at: funds.slice(0, i).reduce((sum, g) => sum + (g.share / total) * C, 0) }))
  return (
    <div className="relative h-[120px] w-[120px] shrink-0" aria-hidden>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth="14" className="stroke-slate-100 dark:stroke-white/10" />
        {segs.map((f) => (
            <circle
              key={f.ticker}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={f.color}
              strokeWidth={active === f.ticker ? 16 : 14}
              strokeDasharray={`${Math.max(0.1, f.len - gap)} ${C}`}
              strokeDashoffset={-f.at}
              onMouseEnter={() => onActive(f.ticker)}
              onMouseLeave={() => onActive(null)}
              className={cn('cursor-pointer transition-[opacity,stroke-width]', active && active !== f.ticker && 'opacity-30')}
            />
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[20px] font-bold leading-none tabular-nums text-text-primary">{center}</span>
        <span className="mt-1 text-[11px] font-medium text-text-secondary">{centerSub}</span>
      </div>
    </div>
  )
}

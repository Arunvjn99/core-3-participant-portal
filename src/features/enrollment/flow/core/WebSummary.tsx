import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Info, PiggyBank } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconTile } from '@/design-system/icons'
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

const CARD = 'rounded-[20px] bg-surface-card p-5 ring-1 ring-slate-200/70 sm:p-6 dark:ring-white/10'
const CARD_TITLE = 'text-[16px] font-bold text-text-primary'
/** The app paints every table dark navy in dark mode; inside these cards the tables sit on the card instead */
const TABLE_ON_CARD = '[[data-theme=dark]_&_:is(table,thead,tr,tr:hover)]:!bg-transparent'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900'

/**
 * The full summary as an interactive page: the same plan as the printable form, broken down so it can be explored.
 * Every amount follows one switch (per paycheck, month or year); bars, years and funds open up on hover, focus or tap.
 */
export function WebSummary(p: WebSummaryProps) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('month')
  /** With monthly paychecks, per paycheck and per month are the same figure, so only one is offered */
  const periodsShown: Period[] = p.periods === 12 ? ['month', 'year'] : ['paycheck', 'month', 'year']
  const [activeFlow, setActiveFlow] = useState<string | null>(null)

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
  const shareMax = Math.max(1, ...funds.map((f) => fundShare(f.ticker)))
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

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4">
      {/* Title and plan, with one switch for every amount on the page */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">{t('enrollment.core.web.title')}</h2>
          <p className="mt-0.5 text-[14px] font-semibold text-text-primary">
            {p.planName}
            <span className="font-normal text-text-secondary">{` · ${p.planType}`}</span>
          </p>
          <p className="mt-1 text-[13px] text-text-secondary">{t('enrollment.core.web.intro')}</p>
        </div>
        <div role="group" aria-label={t('enrollment.core.web.period_label')} className="inline-flex rounded-full bg-slate-100 p-1 dark:bg-white/[0.08]">
          {periodsShown.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
              className={cn('h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors', FOCUS, period === k ? 'bg-white text-[#2563EB] shadow-sm dark:bg-slate-900 dark:text-blue-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')}
            >
              {t(`enrollment.core.web.tab_${k}`)}
            </button>
          ))}
        </div>
      </div>

      {/* At a glance: what goes in, split between you and your employer, beside where it leads by retirement */}
      <section
        aria-labelledby="web-glance"
        className={cn(CARD, 'grid gap-6 bg-[linear-gradient(135deg,#EFF5FF_0%,rgba(239,245,255,0)_55%)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-0 dark:bg-[linear-gradient(135deg,rgba(37,99,235,0.16)_0%,rgba(37,99,235,0)_55%)]')}
      >
        <div className="flex min-w-0 flex-col lg:pr-8">
          <h3 id="web-glance" className="text-[13px] font-medium text-text-secondary">{t('enrollment.core.web.kpi_total')}</h3>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-text-primary">{money(ofYear(yearlyIn))}</span>
            <span className="text-[13px] text-text-secondary">{periodInText}</span>
          </p>
          <p className="mt-2 text-[13px] text-text-secondary">{t('enrollment.core.web.glance_split', { you: money(ofYear(yearlyYou)), employer: money(ofYear(match)) })}</p>
          {/* One bar for everything going in: your sources in blues, the match in green. Hover a part or a row to pick it out */}
          <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" aria-hidden>
            {parts.map((s) => (
              <span
                key={s.key}
                onMouseEnter={() => setActiveFlow(s.key)}
                onMouseLeave={() => setActiveFlow(null)}
                className={cn('h-full transition-opacity', s.bar, activeFlow && activeFlow !== s.key && 'opacity-30')}
                style={{ width: `${(s.amount / (yearlyIn || 1)) * 100}%`, minWidth: s.amount > 0 ? 6 : 0 }}
              />
            ))}
          </div>
          <ul className="-mx-2 mt-3 grid grid-cols-2 gap-1">
            {parts.map((s) => (
              <li key={s.key} className="min-w-0">
                <button
                  type="button"
                  onMouseEnter={() => setActiveFlow(s.key)}
                  onMouseLeave={() => setActiveFlow(null)}
                  onFocus={() => setActiveFlow(s.key)}
                  onBlur={() => setActiveFlow(null)}
                  className={cn('flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors', FOCUS, activeFlow === s.key && 'bg-white/80 dark:bg-white/[0.06]')}
                >
                  <span className={cn('mt-[5px] h-2 w-2 shrink-0 rounded-full', s.bar)} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[12px] font-medium text-text-secondary">{s.label}</span>
                    <span className={cn('block text-[17px] font-bold leading-6 tabular-nums text-text-primary', s.tone)}>{s.value}</span>
                    <span className="block text-[12px] text-text-secondary">{s.note}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Where it leads: the balance at retirement, with every year to explore */}
        <div className="min-w-0 border-t border-slate-200/80 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 dark:border-white/10">
          <p className="text-[13px] font-medium text-text-secondary">{t('enrollment.core.web.kpi_proj', { age: p.retireAge })}</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-text-primary">{p.compact(p.projected)}</span>
            <span className="text-[12px] text-text-secondary">{`${t('enrollment.core.not_guaranteed')} · ${t('enrollment.core.proj_basis', { rate: p.growthPct })}`}</span>
          </p>
          {/* Balance (y) by age (x), each axis named; the line is drawn to fill the plot, so its height is set here */}
          <div className="mt-4 flex gap-1">
            <span className="flex w-4 shrink-0 items-center justify-center pb-10" aria-hidden>
              <span className="-rotate-90 whitespace-nowrap text-[11px] font-medium text-text-secondary">{t('enrollment.core.web.axis_balance')}</span>
            </span>
            <div className="min-w-0 flex-1">
              <div className="relative h-[150px] pl-11">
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
                    height={150}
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
              <p className="mt-1 pl-11 text-center text-[11px] font-medium text-text-secondary" aria-hidden>{t('enrollment.core.web.axis_age')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* The employer's match beside how your rate rises; the two cards share one height */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Employer match: what this rate earns, then the sum and the US rules behind it */}
        <section className={cn(CARD, 'flex flex-col')} aria-labelledby="web-match">
          <div className="flex items-start gap-3">
            <IconTile icon={PiggyBank} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h3 id="web-match" className={CARD_TITLE}>{t('enrollment.core.web.match_title')}</h3>
                <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold', fullyMatched ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200')}>
                  {fullyMatched ? t('enrollment.core.m_match_full') : t('enrollment.core.m_match_gap', { amount: `${money((fullMatch - match) / 12)}${t('enrollment.core.unit_month')}` })}
                </span>
              </div>
              <p className="text-[13px] text-text-secondary">{p.matchIntro}</p>
            </div>
          </div>

          <dl className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <dt className="text-[12px] text-text-secondary">{t('enrollment.core.web.match_you_get', { period: periodInTitle })}</dt>
              <dd className="text-[28px] font-bold leading-tight tabular-nums text-emerald-600 dark:text-emerald-400">{`+${money(ofYear(match))}`}</dd>
            </div>
            {/* The most on offer only shows while some of it is still on the table */}
            {!fullyMatched && (
              <div className="text-right">
                <dt className="text-[12px] text-text-secondary">{t('enrollment.core.web.match_max', { period: periodInTitle })}</dt>
                <dd className="text-[18px] font-bold tabular-nums text-text-primary">{`+${money(ofYear(fullMatch))}`}</dd>
              </div>
            )}
          </dl>
          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={p.cap}
            aria-valuenow={matchedRate}
            aria-label={t('enrollment.core.web.match_meter', { rate: matchedRate, cap: p.cap })}
          >
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (matchedRate / p.cap) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] text-text-secondary">{t('enrollment.core.web.match_meter', { rate: matchedRate, cap: p.cap })}</p>

          {limitNotes.length > 0 && (
            <ul className="mt-4 space-y-1.5 rounded-xl bg-slate-50 px-3 py-2.5 text-[12px] leading-snug text-text-secondary dark:bg-white/[0.05]">
              {limitNotes.map((line) => (
                <li key={line} className="flex gap-1.5">
                  <Info className="mt-px h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}

          {/* How the match is paid, at the foot of the card */}
          <dl className="mt-auto divide-y divide-slate-200/80 pt-5 text-[13px] dark:divide-white/10">
            {matchFacts.map((f) => (
              <div key={f.label} className="flex items-baseline justify-between gap-4 py-2.5 first:border-t first:border-slate-200/80 dark:first:border-white/10">
                <dt className="text-text-secondary">{f.label}</dt>
                <dd className="text-right font-semibold text-text-primary">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Auto-increase: the three facts that matter, then every raise to come with its date and what you'd save */}
        <section className={cn(CARD, 'flex flex-col')} aria-labelledby="web-auto">
          <div className="flex items-start gap-3">
            <IconTile name="goals" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h3 id="web-auto" className={CARD_TITLE}>{t('enrollment.core.row_auto')}</h3>
                <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold', autoOn ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300')}>
                  {t(autoOn ? 'enrollment.core.web.auto_on' : 'enrollment.core.web.auto_off_tag')}
                </span>
              </div>
              <p className="text-[13px] text-text-secondary">
                {autoOn ? t('enrollment.core.web.auto_sub', { by: p.auto.raiseBy, when: p.auto.when, cap: p.auto.stopAt }) : t('enrollment.core.web.auto_off')}
              </p>
            </div>
          </div>

          {autoOn && (
            <>
              {/* Three tiles side by side; on a phone, three rows with the figure on the right */}
              <dl className="mt-5 grid gap-2 sm:grid-cols-3">
                {[
                  { label: t('enrollment.core.web.auto_f_by'), value: `+${p.auto.raiseBy}%`, sub: p.auto.whenLabel },
                  { label: t('enrollment.core.web.auto_f_next'), value: steps[0].date, sub: t('enrollment.core.web.auto_f_next_sub', { rate: steps[0].rate }) },
                  { label: t('enrollment.core.web.auto_f_cap'), value: `${p.auto.stopAt}%`, sub: t('enrollment.core.web.auto_f_cap_sub', { date: steps[steps.length - 1].date }) },
                ].map((f) => (
                  <div key={f.label} className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 sm:block dark:bg-white/[0.05]">
                    <dt className="text-[11px] font-medium text-text-secondary">{f.label}</dt>
                    <dd className="text-right sm:mt-0.5 sm:text-left">
                      <span className="block text-[15px] font-bold leading-5 tabular-nums text-text-primary">{f.value}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">{f.sub}</span>
                    </dd>
                  </div>
                ))}
              </dl>

              <div className={cn('mt-4', TABLE_ON_CARD)}>
                <table className="w-full text-[13px]">
                  <caption className="sr-only">{t('enrollment.core.sum_schedule')}</caption>
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[12px] text-text-secondary dark:border-white/10">
                      <th scope="col" className="py-1.5 pr-3 font-semibold">{t('enrollment.core.web.auto_when')}</th>
                      <th scope="col" className="py-1.5 pr-3 font-semibold">{t('enrollment.core.web.auto_rate')}</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-semibold">{t('enrollment.core.web.auto_amount', { period: periodInTitle })}</th>
                      <th scope="col" className="py-1.5 text-right font-semibold">{t('enrollment.core.web.auto_change')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[{ date: t('enrollment.core.web.auto_today'), rate: p.total, yearly: yearlyYou }, ...steps].map((row, i) => (
                      <tr key={row.date} className="border-b border-slate-100 last:border-0 dark:border-white/[0.06]">
                        <th scope="row" className={cn('whitespace-nowrap py-2 pr-3 text-left text-text-primary', i === 0 ? 'font-semibold' : 'font-medium')}>{row.date}</th>
                        <td className="py-2 pr-3">
                          <span className="flex items-center gap-2">
                            <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-white/10" aria-hidden>
                              <span className={cn('block h-full rounded-full', i === 0 ? 'bg-slate-400' : 'bg-[#2563EB] dark:bg-blue-400')} style={{ width: `${Math.min(100, (row.rate / p.auto.stopAt) * 100)}%` }} />
                            </span>
                            <span className="font-semibold tabular-nums text-text-primary">{`${row.rate}%`}</span>
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold tabular-nums text-text-primary">{p.money(ofYear(row.yearly))}</td>
                        <td className="py-2 text-right tabular-nums text-text-secondary">{i === 0 ? '' : `+${p.money(ofYear(row.yearly - yearlyYou))}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Where each raise goes, and what it means for the match */}
              <p className="mt-auto pt-4 text-[12px] leading-snug text-text-secondary">
                {`${t(`enrollment.core.web.auto_goes_${p.auto.goesTo}`)} ${fullyMatched ? t('enrollment.core.web.auto_match_full', { cap: p.cap }) : t('enrollment.core.web.auto_match_grows', { cap: p.cap })}`}
              </p>
            </>
          )}
        </section>
      </div>

      {/* Investments, full width: one row per fund, one column per source */}
      <section className={CARD} aria-labelledby="web-funds">
        <div className="flex items-center gap-3">
          <IconTile name="investments" />
          <div>
            <h3 id="web-funds" className={CARD_TITLE}>{t('enrollment.core.sheet_invest')}</h3>
            <p className="text-[13px] text-text-secondary">{t('enrollment.core.web.funds_sub', { invest: p.investLabel, growth: p.growthPct })}</p>
          </div>
        </div>
          <div className={cn('mt-4 overflow-x-auto', TABLE_ON_CARD)}>
            <table className="w-full border-collapse text-[12px] sm:text-[13px]">
              <caption className="sr-only">{t('enrollment.core.ed.funds')}</caption>
              <thead>
                <tr className="border-b border-slate-200 text-[12px] text-text-secondary dark:border-white/10">
                  <th scope="col" className="py-2 pr-3 text-left font-semibold">{t('enrollment.core.ed.funds')}</th>
                  <th scope="col" className="hidden w-[28%] py-2 pl-3 text-left font-semibold md:table-cell">{t('enrollment.core.web.fund_share')}</th>
                  {p.fundGroups.map((g) => (
                    // Long source names (Spanish) wrap onto two lines rather than pushing a column out of view
                    <th key={g.key} scope="col" className="py-2 pl-2 text-right align-bottom font-semibold sm:pl-3">
                      <span className="inline-flex items-center justify-end gap-1.5 text-balance">
                        <span className={cn('hidden h-2 w-2 shrink-0 rounded-full sm:inline-block', g.bar)} aria-hidden />
                        {g.label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {funds.map((fund) => (
                  <tr key={fund.ticker} className="border-b border-slate-100 align-top dark:border-white/[0.06]">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                      <span className="flex items-start gap-2 sm:gap-2.5">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5" style={{ backgroundColor: fund.color }} aria-hidden />
                        <span className="min-w-0">
                          <span className="block font-semibold text-text-primary">{fund.name}</span>
                          <span className="block text-[12px] text-text-secondary">{fund.assetClass ? `${fund.ticker} · ${fund.assetClass}` : fund.ticker}</span>
                        </span>
                      </span>
                    </th>
                    {/* Its share of everything you put in, as a bar in the fund's colour */}
                    <td className="hidden py-2.5 pl-3 md:table-cell">
                      <span className="flex items-center gap-2.5 pt-1">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" aria-hidden>
                          <span className="block h-full rounded-full" style={{ width: `${(fundShare(fund.ticker) / shareMax) * 100}%`, backgroundColor: fund.color }} />
                        </span>
                        <span className="w-9 text-right font-semibold tabular-nums text-text-primary">{`${fundShare(fund.ticker)}%`}</span>
                      </span>
                    </td>
                    {p.fundGroups.map((g) => {
                      const pct = g.funds.find((f) => f.ticker === fund.ticker)?.pct ?? 0
                      return (
                        <td key={g.key} className={cn('py-2.5 pl-2 text-right tabular-nums sm:pl-3', pct > 0 ? 'font-semibold text-text-primary' : 'text-text-secondary')}>
                          {`${pct}%`}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
              {/* What goes into each source, in the period picked above */}
              <tfoot>
                <tr className="text-[12px]">
                  <th scope="row" className="pt-2.5 pr-3 text-left font-semibold text-text-secondary">{t('enrollment.core.web.fund_in', { period: periodInTitle })}</th>
                  <td className="hidden md:table-cell" aria-hidden />
                  {p.fundGroups.map((g) => (
                    <td key={g.key} className="pt-2.5 pl-2 text-right font-semibold tabular-nums text-text-primary sm:pl-3">{p.money(ofYear(g.yearly))}</td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
      </section>
    </div>
  )
}

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle, Check, ChevronDown, ChevronLeft, ChevronRight, Gauge, Headset, Landmark, Lightbulb, Minus, Plus, Search, SlidersHorizontal, Target, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CYCLES, STYLE_TO_RISK, nextIncreaseDate, type InvestMode } from '@/features/plan/electionsData'
import { RiskQuestionnaire } from '@/features/plan/RiskQuestionnaire'
import { fundCatalog } from '../../investmentCatalog'
import { PLAN_CONFIG, PLAN_LIMITS, employerMatch } from '../../agent/planConfig'
import { AppIcon } from '@/design-system/icons'
import { AdvisorBookingFlow, type BookingView } from '@/features/advisors/AdvisorModal'
import { SOURCE_KEYS, activeSources, byAssetClass, clamp, fundColor, fundMeta, limitTyping, round2, rowsTotal, sourceRisk, sourceRows, type Election, type SourceKey } from './model'
import { useTheme } from '@/core/hooks/useTheme'
import { RangeSlider } from '@/design-system/components/RangeSlider'
import { InfoTip, Stepper, Switch } from './ui'
import { FundLineup } from './FundLineup'

interface Ctx {
  salary: number
  periods: number
  locale: string
  now: number
  retireAge?: number
  /** For auto-increase: the balance at retirement with and without the settings being edited, and where the rate goes */
  autoImpact?: (e: Election) => { projected: number; without: number; from: number; to: number; reach: string | null }
  /** Short money, as on the page ($1.20M, $845K) */
  format?: (v: number) => string
}

const label = 'text-[13px] font-medium text-slate-900 dark:text-white'
const hint = 'text-[12px] leading-[1.5] text-slate-500 dark:text-gray-400'
/** Section headings in every editor: a step above the row labels */
const heading = 'text-[15px] font-semibold text-slate-900 dark:text-white'

function Field({ title, tip, children, aside }: { title: string; tip?: { label: string; text: string }; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className={cn(heading, 'flex items-center gap-1')}>
          {title}
          {tip && <InfoTip label={tip.label} text={tip.text} />}
        </p>
        {aside}
      </div>
      {children}
    </div>
  )
}

const SOURCE_DOT: Record<SourceKey, string> = { preTax: 'bg-blue-600', roth: 'bg-violet-500', afterTax: 'bg-sky-400' }

const ASSET_COLOR: Record<string, string> = { Equity: '#22c55e', 'Fixed Income': '#3b82f6', International: '#a855f7', 'Real Estate': '#f59e0b' }
const SOURCE_SHORT: Record<SourceKey, string> = { preTax: 'src_pre', roth: 'src_roth', afterTax: 'src_after' }
const SOURCE_TAX: Record<SourceKey, { key: string; badge: string }> = {
  preTax: { key: 'tax_deferred', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  roth: { key: 'tax_free', badge: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  afterTax: { key: 'taxable', badge: 'bg-slate-100 text-slate-600 dark:bg-gray-700 dark:text-gray-300' },
}

/** Whether your employer matches each type: Pre-Tax and Roth count toward the match, After-Tax doesn't */
const MATCHED: Record<SourceKey, boolean> = { preTax: true, roth: true, afterTax: false }

/** How each type works: one column each, with what goes in a month, one plain sentence, and whether it's matched */
function SourceGuide({ value, monthly }: { value: Election; monthly: Record<SourceKey, string> }) {
  const { t } = useTranslation()
  const keys: SourceKey[] = ['preTax', 'roth', 'afterTax']
  return (
    <section aria-labelledby="source-guide-title">
      <p id="source-guide-title" className={heading}>{t('enrollment.core.ed.cmp_title')}</p>
      <ul className="mt-2 grid grid-cols-1 divide-y divide-slate-200/80 rounded-xl bg-white ring-1 ring-slate-200/80 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:bg-white/[0.03] dark:ring-white/10">
        {keys.map((k) => (
          <li key={k} className="flex flex-col px-3.5 py-3">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 dark:text-white">
              <span className={cn('h-2 w-2 shrink-0 rounded-full', SOURCE_DOT[k])} aria-hidden />
              {t(`plan.src_${k}`)}
            </span>
            <span className="mt-1 text-[16px] font-semibold tabular-nums text-slate-900 dark:text-white">
              {monthly[k]}
              <span className="ml-1 text-[12px] font-normal text-slate-500 dark:text-gray-400">{`· ${value[k]}%`}</span>
            </span>
            <span className="mt-1.5 flex-1 text-[12px] leading-[1.5] text-slate-600 dark:text-gray-300">{t(`enrollment.core.ed.type_${k}`)}</span>
            <span
              className={cn(
                'mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                MATCHED[k] ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-gray-400',
              )}
            >
              {MATCHED[k] && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
              {MATCHED[k] ? t('enrollment.core.ed.type_matched') : t('enrollment.core.ed.type_not_matched')}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ── Contribution ──
export function ContributionEditor({ value, onChange, ctx, onPendingChange }: { value: Election; onChange: (e: Election) => void; ctx: Ctx; onPendingChange?: (pending: boolean) => void }) {
  const { t } = useTranslation()
  const money = (v: number) => `$${Math.round(v).toLocaleString(ctx.locale)}`
  const cap = PLAN_CONFIG.match.capPercent
  const [min, max] = PLAN_LIMITS.rate
  const total = round2(value.preTax + value.roth + value.afterTax)
  // After-tax savings aren't matched
  const match = employerMatch(ctx.salary, round2(value.preTax + value.roth))
  const fullMatch = employerMatch(ctx.salary, cap)
  const set = (preTax: number, roth: number) => onChange({ ...value, preTax: round2(preTax), roth: round2(roth) })
  const outOfRange = total < min || total > max
  /** Points short of the full match: only pre-tax and Roth count toward it */
  const matchGap = round2(Math.max(0, cap - (value.preTax + value.roth)))
  const showMatchTip = match < fullMatch && matchGap > 0 && total + matchGap <= max
  /** Pre-Tax alone is under the match, though Roth already makes up the rest: moving savings into Pre-Tax keeps the
   *  full match and the same total, and lowers taxable pay now */
  const deferral = round2(value.preTax + value.roth)
  const showPreTaxTip = !showMatchTip && value.preTax < cap && deferral >= cap && value.roth > 0

  /** A new total: increases go to Pre-Tax; decreases come out of Pre-Tax, then Roth, then After-Tax */
  const setTotal = (target: number, unit = value.unit) => {
    const next = clamp(round2(target), min, max)
    const change = round2(next - total)
    if (change === 0 && unit !== value.unit) return onChange({ ...value, unit })
    if (change === 0) return
    let { preTax, roth, afterTax } = value
    if (change > 0) preTax = round2(preTax + change)
    else {
      let take = -change
      const cut = (v: number) => { const d = Math.min(v, take); take = round2(take - d); return round2(v - d) }
      preTax = cut(preTax); roth = cut(roth); afterTax = cut(afterTax)
    }
    onChange({ ...value, unit, preTax, roth, afterTax })
  }
  /** Percent of pay or dollars per paycheck: the box shows the one picked, and either can be typed */
  const isDollar = value.unit === 'dollar'
  const perCheck = ctx.salary / ctx.periods
  const toPct = (dollars: number) => (perCheck > 0 ? (dollars / perCheck) * 100 : 0)
  const shown = isDollar ? Math.round((perCheck * total) / 100) : total
  const [draft, setDraft] = useState<string | null>(null)
  /** The total's range in the unit picked: 1%–25% of pay, or the same as whole dollars a paycheck */
  const minShown = isDollar ? Math.ceil((perCheck * min) / 100) : min
  const maxShown = isDollar ? Math.floor((perCheck * max) / 100) : max
  const fmtShown = (v: number) => (isDollar ? money(v) : `${v}%`)
  /** A typed total outside the range: shown in red with the range, and not applied */
  const draftNum = draft === null ? NaN : parseFloat(draft)
  const badTotal = Number.isFinite(draftNum) && (draftNum < minShown || draftNum > maxShown)
  const commit = (raw: string) => {
    const n = parseFloat(raw)
    if (!Number.isFinite(n)) return setDraft(null)
    if (n < minShown || n > maxShown) return
    setTotal(isDollar ? toPct(n) : n)
    setDraft(null)
  }
  /** -/+ move a whole point, or $10 a paycheck */
  const step = (dir: 1 | -1) => {
    setDraft(null)
    setTotal(isDollar ? toPct(Math.round((perCheck * total) / 100) + dir * 10) : Math.round(total) + dir)
  }
  /** Sources typed outside their own range */
  const [badSources, setBadSources] = useState<Record<SourceKey, boolean>>({ preTax: false, roth: false, afterTax: false })
  const anyBad = badTotal || Object.values(badSources).some(Boolean)
  useEffect(() => {
    onPendingChange?.(anyBad)
  }, [anyBad, onPendingChange])
  useEffect(() => () => onPendingChange?.(false), [onPendingChange])
  const monthly = (ctx.salary * total) / 100 / 12
  const monthlyOf = (pct: number) => (ctx.salary * pct) / 100 / 12
  /** A share of pay, written in the unit picked: "2%" or "$142 a paycheck" */
  const inUnit = (pct: number) => (isDollar ? money((perCheck * pct) / 100) : `${round2(pct)}%`)
  const roundBtn =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/70 disabled:opacity-40 dark:bg-gray-900 dark:text-gray-200 dark:ring-white/15 dark:hover:bg-gray-800'
  const bold = { b: <strong className="font-semibold text-slate-900 dark:text-white" /> }

  /** Percent only: the source steppers no longer switch to dollars */
  const source = (key: 'preTax' | 'roth' | 'afterTax') => {
    const pct = value[key]
    /** The plan's range for this source, never past the plan's limit on the total */
    const limit = PLAN_CONFIG.sources[key]
    const srcMax = Math.min(limit.max, max)
    const setPct = (v: number) => {
      const next = round2(clamp(v, limit.min, srcMax))
      onChange(
        key === 'afterTax'
          ? { ...value, afterTax: next }
          : { ...value, preTax: key === 'preTax' ? next : value.preTax, roth: key === 'roth' ? next : value.roth },
      )
    }
    const bad = badSources[key]
    return (
      <div className="flex items-start justify-between gap-3 py-1.5 sm:flex-col sm:justify-start sm:gap-2 sm:px-4 sm:py-0 sm:first:pl-0 sm:last:pr-0">
        <p className={cn(label, 'flex items-center gap-1 pt-2 sm:pt-0')}>
          {t(`plan.src_${key}`)}
          <InfoTip label={t(`plan.src_${key}`)} text={t(`plan.def.explain_${key}`)} />
        </p>
        <div className="flex flex-col items-end sm:items-start">
          <Stepper
            value={pct}
            onChange={setPct}
            min={limit.min}
            max={srcMax}
            step={0.5}
            label={`${t(`plan.src_${key}`)} %`}
            suffix="%"
            describedBy={`range-${key}`}
            onInvalid={(b) => setBadSources((prev) => (prev[key] === b ? prev : { ...prev, [key]: b }))}
          />
          <p id={`range-${key}`} role={bad ? 'alert' : undefined} className={cn('mt-1 text-[12px]', bad ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-gray-400')}>
            {bad
              ? t('enrollment.core.ed.err_range', { min: `${limit.min}%`, max: `${srcMax}%` })
              : t('enrollment.core.ed.range', { min: `${limit.min}%`, max: `${srcMax}%` })}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Your contribution: the total, stepped a whole point at a time, and what it takes from each month's pay */}
      <div className="text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-gray-400">{t('enrollment.contribution_page.your_contribution')}</p>
        {/* The total as a box you can type in, -/+ either side, and whether it's a percent of pay or dollars a paycheck */}
        <div className="mt-2 flex items-center justify-center gap-2.5">
          <button type="button" onClick={() => step(-1)} disabled={total <= min} className={roundBtn} aria-label={t('enrollment.contribution_page.decrease')}>
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <label className={cn('flex h-[52px] w-[150px] items-center justify-center gap-0.5 rounded-2xl bg-white px-3 ring-1 transition-shadow focus-within:ring-2 dark:bg-gray-900', badTotal ? 'ring-2 ring-red-500 focus-within:ring-red-500' : 'ring-slate-200 focus-within:ring-blue-500 dark:ring-white/15')}>
            {isDollar && <span className="text-[24px] font-bold text-blue-600/70 dark:text-blue-300/70" aria-hidden>$</span>}
            <input
              type="text"
              inputMode="decimal"
              value={draft ?? String(shown)}
              onChange={(e) => setDraft(limitTyping(e.target.value, maxShown, isDollar ? 0 : 2))}
              onBlur={(e) => commit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  step(e.key === 'ArrowUp' ? 1 : -1)
                }
              }}
              aria-label={`${t('enrollment.contribution_page.your_contribution')} (${isDollar ? t('enrollment.core.ed.unit_usd') : t('enrollment.core.ed.unit_pct')})`}
              aria-invalid={badTotal || undefined}
              aria-describedby={badTotal ? 'contribution-range' : undefined}
              className={cn('w-0 min-w-0 flex-1 bg-transparent text-center text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums focus:outline-none', badTotal ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-300')}
            />
            {!isDollar && <span className="text-[24px] font-bold text-blue-600/70 dark:text-blue-300/70" aria-hidden>%</span>}
          </label>
          <button type="button" onClick={() => step(1)} disabled={total >= max} className={roundBtn} aria-label={t('enrollment.contribution_page.increase')}>
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {/* Only when the typed total is out of range: what it can be */}
        {badTotal && (
          <p id="contribution-range" role="alert" className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400">
            {t('enrollment.core.ed.err_range', { min: fmtShown(minShown), max: fmtShown(maxShown) })}
          </p>
        )}
        <div role="group" aria-label={t('enrollment.core.ed.unit_label')} className="mx-auto mt-2 inline-flex rounded-full bg-slate-100 p-0.5 dark:bg-white/[0.06]">
          {(['percent', 'dollar'] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={value.unit === u || (u === 'percent' && !isDollar)}
              onClick={() => {
                setDraft(null)
                setTotal(total, u)
              }}
              className={cn(
                'h-7 rounded-full px-3 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                (u === 'dollar') === isDollar ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-900 dark:text-blue-300' : 'text-slate-600 hover:text-slate-900 dark:text-gray-300 dark:hover:text-white',
              )}
            >
              {u === 'dollar' ? t('enrollment.core.ed.unit_usd') : t('enrollment.core.ed.unit_pct')}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[14px] text-slate-500 dark:text-gray-400">
          {isDollar ? (
            <><span className="font-bold text-slate-900 dark:text-white">{`${total}%`}</span> {t('enrollment.core.ed.of_your_pay')}</>
          ) : (
            <><span className="font-bold text-slate-900 dark:text-white">{money(monthly)}</span> {t('enrollment.contribution_page.per_month_from_pay')}</>
          )}
        </p>
        {/* Short of the full match, and the pro tip below can't fix it in one tap: a quiet nudge */}
        <AnimatePresence initial={false}>
          {match < fullMatch && !showMatchTip && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="mx-auto mt-2 w-fit max-w-full rounded-full bg-amber-50 px-3 py-1 text-[13px] font-medium leading-snug text-amber-800 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20"
            >
              <Target className="-mt-0.5 mr-1.5 inline h-3.5 w-3.5 align-middle" aria-hidden />
              {t(isDollar ? 'enrollment.core.ed.match_gap_usd' : 'enrollment.core.ed.match_gap', { amount: money(fullMatch - match), rate: cap, dollars: inUnit(cap) })}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <Field title={t('enrollment.core.ed.by_source')}>
        {/* The three sources: rows on phones, side by side from small screens up, so the panel has no wide empty middle */}
        <div className="divide-y divide-slate-100 dark:divide-gray-800 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {source('preTax')}
          {source('roth')}
          {source('afterTax')}
        </div>

        {/* Pro tip: one line under the sources, with the change one tap away */}
        <AnimatePresence initial={false}>
          {(showPreTaxTip || showMatchTip) && (
            <motion.div key={showMatchTip ? 'match-tip' : 'pretax-tip'} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden pt-3">
              <div className="flex items-center gap-2.5 rounded-xl bg-amber-50/80 py-1.5 pl-3 pr-1.5 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:ring-amber-400/20">
                <AppIcon icon={Lightbulb} size="inline" className="text-amber-600 dark:text-amber-300" label={t('enrollment.core.pro_tip')} />
                <p className="min-w-0 flex-1 text-[13px] leading-snug text-slate-700 dark:text-gray-200">
                  {showMatchTip ? (
                    <Trans i18nKey={isDollar ? 'enrollment.core.match_protip_usd' : 'enrollment.core.match_protip'} values={{ gap: isDollar ? inUnit(matchGap) : matchGap, amount: money((fullMatch - match) / 12) }} components={bold} />
                  ) : (
                    <Trans i18nKey={isDollar ? 'enrollment.core.match_protip_pre_usd' : 'enrollment.core.match_protip_pre'} values={{ move: isDollar ? inUnit(cap - value.preTax) : round2(cap - value.preTax) }} components={bold} />
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => (showMatchTip ? set(value.preTax + matchGap, value.roth) : set(cap, deferral - cap))}
                  className="inline-flex h-7 shrink-0 items-center rounded-full bg-white px-3 text-[12px] font-semibold text-slate-900 ring-1 ring-amber-200 transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-gray-900 dark:text-white dark:ring-amber-400/30 dark:hover:bg-gray-800"
                >
                  {t('enrollment.core.tip_apply')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {outOfRange && <p role="alert" className="mt-1 text-[12px] font-medium text-red-600">{t('enrollment.feed.err_rate', { min, max, total })}</p>}
      </Field>

      {/* What a month looks like, said in one sentence: yours + your employer's = what goes into your account.
          Title, match badge and the month's total share one row, so the card stays short. */}
      <div className="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/[0.04]">
        <div className="flex items-center justify-between gap-3">
          <p className={cn(heading, 'min-w-0')}>{t('enrollment.core.ed.impact_title')}</p>
          {/* The month's total, the number that matters most */}
          <p className="shrink-0 whitespace-nowrap text-right">
            <span className="text-[22px] font-bold leading-none tabular-nums text-slate-900 dark:text-white">{money(monthly + match / 12)}</span>
            <span className="text-[13px] font-medium text-slate-500 dark:text-gray-400">{t('enrollment.core.unit_month_short')}</span>
          </p>
        </div>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-slate-600 dark:text-gray-300">
          <Trans
            i18nKey="enrollment.core.ed.impact_line"
            values={{ you: money(monthly), employer: money(match / 12) }}
            components={{
              you: <strong className="font-semibold text-blue-700 dark:text-blue-300" />,
              emp: <strong className="font-semibold text-emerald-700 dark:text-emerald-400" />,
            }}
          />
          {/* Right after the employer's part, which is what it's about */}
          {match >= fullMatch && (
            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 align-[1px] text-[11px] font-semibold leading-4 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
              {t('enrollment.core.m_match_full')}
            </span>
          )}
        </p>
        {/* The month's total as one bar: your part and your employer's */}
        <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" aria-hidden>
          <span className="h-full bg-blue-600 transition-[width] duration-300" style={{ width: `${monthly + match / 12 > 0 ? (monthly / (monthly + match / 12)) * 100 : 0}%` }} />
          <span className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${monthly + match / 12 > 0 ? (match / 12 / (monthly + match / 12)) * 100 : 0}%` }} />
        </div>
      </div>

      {/* How each type works, each with what goes into it a month */}
      <SourceGuide value={value} monthly={{ preTax: `${money(monthlyOf(value.preTax))}${t('enrollment.core.unit_month_short')}`, roth: `${money(monthlyOf(value.roth))}${t('enrollment.core.unit_month_short')}`, afterTax: `${money(monthlyOf(value.afterTax))}${t('enrollment.core.unit_month_short')}` }} />
    </div>
  )
}

// ── Auto-increase ──
export function AutoIncreaseEditor({ value, onChange, ctx }: { value: Election; onChange: (e: Election) => void; ctx: Ctx }) {
  const { t } = useTranslation()
  const a = value.auto
  const setAuto = (next: Partial<Election['auto']>) => onChange({ ...value, auto: { ...a, ...next } })
  const both = value.preTax > 0 && value.roth > 0
  const sources: ('preTax' | 'roth')[] = a.sourceWise && both ? ['preTax', 'roth'] : ['preTax']
  const next = nextIncreaseDate(a.cycle, ctx.now, ctx.now).toLocaleDateString(ctx.locale, { month: 'long', day: 'numeric', year: 'numeric' })
  const [planStepMin, stepMax] = PLAN_LIMITS.autoAmount
  /** The slider starts at 0%: no yearly raise, so auto-increase is off */
  const stepMin = 0
  const zero = a.amount.preTax === 0
  /** Settings stay open at 0% so the raise can be dragged back up */
  const showSettings = a.enabled || zero
  const [capMin, capMax] = PLAN_LIMITS.autoCap
  const sliderValue = 'text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white'
  const sliderEnds = 'mt-1.5 flex justify-between text-[12px] tabular-nums text-slate-500 dark:text-gray-400'
  const impact = ctx.autoImpact?.(value)
  const fmt = ctx.format

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-4 dark:bg-gray-800/50">
        <div>
          <p className={label}>{t('enrollment.core.ed.auto_title')}</p>
          <p className={cn(hint, 'mt-0.5')}>{a.enabled ? t('enrollment.core.ed.auto_on', { amount: a.amount.preTax, max: a.cap.preTax, date: next }) : t('enrollment.core.ed.auto_off')}</p>
        </div>
        {/* Turning it on from 0% starts at the plan's smallest raise */}
        <Switch
          checked={a.enabled}
          onChange={(v) => setAuto(v && zero ? { enabled: true, amount: { preTax: planStepMin, roth: planStepMin } } : { enabled: v })}
          label={t('enrollment.core.ed.auto_title')}
        />
      </div>

      {/* What these settings do, updated as the sliders move: the balance at retirement, what auto-increase adds to it,
          and where the rate goes */}
      {impact && fmt && (
        <div className="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/[0.04]">
          <div className="flex items-center justify-between gap-3">
            <p className={cn(heading, 'min-w-0')}>{t('enrollment.core.m_proj', { age: ctx.retireAge })}</p>
            <p className="shrink-0 whitespace-nowrap text-[22px] font-bold leading-none tabular-nums text-slate-900 dark:text-white">{fmt(impact.projected)}</p>
          </div>
          <p className="mt-1.5 text-[13px] leading-[1.6] text-slate-600 dark:text-gray-300">
            {!a.enabled ? (
              t('enrollment.core.ed.auto_impact_off', { rate: impact.from })
            ) : !impact.reach ? (
              t('enrollment.core.ed.auto_impact_capped', { rate: impact.from })
            ) : (
              <>
                <Trans
                  i18nKey="enrollment.core.ed.auto_impact_more"
                  values={{ more: fmt(impact.projected - impact.without), age: ctx.retireAge }}
                  components={{ emp: <strong className="font-semibold text-emerald-700 dark:text-emerald-400" /> }}
                />{' '}
                {t('enrollment.core.ed.auto_impact_path', { from: impact.from, to: impact.to, date: impact.reach })}
              </>
            )}
          </p>
        </div>
      )}

      <AnimatePresence initial={false}>
        {showSettings && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="space-y-6 overflow-hidden">
            <div className={cn('transition-opacity', !a.enabled && 'pointer-events-none opacity-40')} aria-disabled={!a.enabled || undefined}>
            <Field title={t('plan.def.cycle')} tip={{ label: t('plan.def.cycle'), text: t('enrollment.core.ed.cycle_tip') }}>
              <div className="space-y-1.5" role="radiogroup" aria-label={t('plan.def.cycle')}>
                {CYCLES.map((c) => {
                  const on = a.cycle === c
                  return (
                    <button key={c} type="button" role="radio" aria-checked={on} onClick={() => setAuto({ cycle: c })} className={cn('flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors', on ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30' : 'border-slate-200 hover:border-slate-300 dark:border-gray-700')}>
                      <span>
                        <span className="block text-[14px] font-medium text-slate-900 dark:text-white">{t(`enrollment.core.ed.cycle_${c}`)}</span>
                        <span className={hint}>{t('enrollment.core.ed.next_on', { date: nextIncreaseDate(c, ctx.now, ctx.now).toLocaleDateString(ctx.locale, { month: 'short', day: 'numeric', year: 'numeric' }) })}</span>
                      </span>
                      <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border', on ? 'border-blue-600 bg-blue-600' : 'border-slate-300')}>{on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                    </button>
                  )
                })}
              </div>
            </Field>
            </div>

            {sources.map((k) => (
              <div key={k} className="space-y-4">
                {sources.length > 1 && <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-400">{t(`plan.src_${k}`)}</p>}
                <Field title={t('enrollment.core.ed.raise_by')} aside={<span className={sliderValue}>{a.amount[k] > 0 ? `+${a.amount[k]}%` : '0%'}</span>}>
                  <RangeSlider
                    min={stepMin}
                    max={stepMax}
                    step={1}
                    value={a.amount[k]}
                    color="#059669"
                    onChange={(n) => {
                      const amount = a.sourceWise ? { ...a.amount, [k]: n } : { preTax: n, roth: n }
                      setAuto({ amount, enabled: amount.preTax > 0 || amount.roth > 0 })
                    }}
                    aria-label={sources.length > 1 ? `${t(`plan.src_${k}`)}: ${t('enrollment.core.ed.raise_by')}` : t('enrollment.core.ed.raise_by')}
                    aria-valuetext={a.amount[k] > 0 ? `+${a.amount[k]}%` : `0%, ${t('enrollment.core.ed.raise_zero')}`}
                  />
                  <div className={sliderEnds} aria-hidden><span>0%</span><span>{`+${stepMax}%`}</span></div>
                  {a.amount[k] === 0 && <p className={cn(hint, 'mt-1.5')}>{t('enrollment.core.ed.raise_zero')}</p>}
                </Field>
                <div className={cn('transition-opacity', !a.enabled && 'pointer-events-none opacity-40')} aria-disabled={!a.enabled || undefined}>
                <Field title={t('enrollment.core.ed.stop_at')} aside={<span className={sliderValue}>{`${a.cap[k]}%`}</span>}>
                  <RangeSlider
                    min={capMin}
                    max={capMax}
                    step={1}
                    value={a.cap[k]}
                    color="#D97706"
                    onChange={(n) => setAuto({ cap: a.sourceWise ? { ...a.cap, [k]: n } : { preTax: n, roth: n } })}
                    aria-label={sources.length > 1 ? `${t(`plan.src_${k}`)}: ${t('enrollment.core.ed.stop_at')}` : t('enrollment.core.ed.stop_at')}
                    aria-valuetext={`${a.cap[k]}%`}
                  />
                  <div className={sliderEnds} aria-hidden><span>{`${capMin}%`}</span><span>{`${capMax}%`}</span></div>
                </Field>
                </div>
              </div>
            ))}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Investments ──
export function InvestmentsEditor({ value, onChange, onScreenChange, ctx }: { value: Election; onChange: (e: Election) => void; /** Tells the panel a next screen has taken its place (the questionnaire, a source's funds, the fund lineup, booking a call), so it can hide its own buttons */ onScreenChange?: (open: boolean) => void; ctx?: Ctx }) {
  const { t } = useTranslation()
  const isDark = useTheme().resolvedMode === 'dark'
  const [query, setQuery] = useState('')
  const [quiz, setQuiz] = useState(false)
  /** Custom Mix: the fund search opens from the foot of the list, only when wanted */
  const [adding, setAdding] = useState(false)
  /** The plan settings stay folded away until asked for */
  const [showMore, setShowMore] = useState(() => value.autoRebalance || value.sdb)
  /** A next screen that takes this panel's place (never a popup on top): booking a call, one source's funds, or the fund lineup */
  const [screen, setScreen] = useState<'advisor' | 'source' | 'lineup' | null>(null)
  /** How far a booking has got on the advisor screen */
  const [bookView, setBookView] = useState<BookingView>('list')
  /** The control that opened a screen gets focus back on the way out; the screen's title takes it on the way in */
  const returnTo = useRef<string | null>(null)
  const screenTitle = useRef<HTMLHeadingElement>(null)
  /** The brokerage note appears under its switch: bring it fully into view so it never sits cut off at the panel's edge */
  const sdbNote = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (value.sdb) sdbNote.current?.scrollIntoView({ block: 'nearest' })
  }, [value.sdb])
  useEffect(() => {
    onScreenChange?.(quiz || screen !== null)
    return () => onScreenChange?.(false)
  }, [quiz, screen, onScreenChange])
  useEffect(() => {
    // A next screen or the questionnaire takes focus on its title; coming back returns it to what opened it
    if (quiz) return void document.getElementById('risk-inline-title')?.focus()
    if (screen) screenTitle.current?.focus()
    else if (returnTo.current) {
      document.getElementById(returnTo.current)?.focus()
      returnTo.current = null
    }
  }, [screen, quiz])
  const openScreen = (next: 'advisor' | 'source' | 'lineup', from: string) => {
    returnTo.current = from
    if (next === 'advisor') setBookView('list')
    setScreen(next)
  }
  const sources = activeSources(value)
  const [pick, setPick] = useState<SourceKey>(sources[0] ?? 'preTax')
  /** Each source has its own mix: this is the one shown and edited below */
  const src = sources.includes(pick) ? pick : (sources[0] ?? 'preTax')
  const rows = sourceRows(value, src)
  const total = rowsTotal(rows)
  /** In the order most people should take them: the plan's own investments (the default, and what most people keep),
   * then their own mix, then matching a risk level */
  const approaches: { value: InvestMode; title: string; desc: string; rank: 'primary' | 'secondary' | 'tertiary' }[] = [
    { value: 'plan_selected', title: t('enrollment.core.ed.mode_plan'), desc: t('enrollment.core.ed.mode_plan_d'), rank: 'primary' },
    { value: 'own', title: t('enrollment.core.ed.mode_own'), desc: t('enrollment.core.ed.mode_own_d'), rank: 'secondary' },
    { value: 'risk_style', title: t('enrollment.core.ed.mode_risk'), desc: t('enrollment.core.ed.mode_risk_d'), rank: 'tertiary' },
  ]
  const openQuiz = (from: string) => {
    returnTo.current = from
    setQuiz(true)
  }
  const setMode = (m: InvestMode) => {
    if (m === value.mode) return
    // Match My Risk Level needs an answer first: it opens the questions, and the choice changes only once they're
    // answered, so backing out of them leaves the mix as it was
    if (m === 'risk_style' && !value.riskStyle) return openQuiz('invest-opt-risk_style')
    // Custom Mix starts from what each source holds now
    onChange({ ...value, mode: m, ownRows: m === 'own' ? (Object.fromEntries(SOURCE_KEYS.map((k) => [k, sourceRows(value, k).map((r) => ({ ...r }))])) as Election['ownRows']) : value.ownRows })
  }
  const setRows = (next: Election['ownRows'][SourceKey]) => onChange({ ...value, ownRows: { ...value.ownRows, [src]: next } })
  const setPct = (ticker: string, pct: number) => setRows(value.ownRows[src].map((r) => (r.ticker === ticker ? { ...r, pct: clamp(Math.round(pct), 0, 100) } : r)))
  const addable = fundCatalog.filter((c) => !value.ownRows[src].some((r) => r.ticker === c.ticker) && (!query.trim() || `${c.name} ${c.ticker}`.toLowerCase().includes(query.trim().toLowerCase())))

  const own = value.mode === 'own'
  const addFund = (ticker: string) => setRows([...value.ownRows[src], { ticker, pct: Math.max(0, 100 - total) }])

  // The questionnaire takes the panel's place while it runs: no popup stacked on the panel
  if (quiz) {
    return (
      <RiskQuestionnaire
        inline
        open
        onClose={() => setQuiz(false)}
        onComplete={(style) => {
          onChange({ ...value, mode: 'risk_style', risk: STYLE_TO_RISK[style], riskStyle: style })
          setQuiz(false)
        }}
      />
    )
  }

  const sectionTitle = heading

  /** Every fund once, with its share of the whole contribution (whole percents that add up) */
  const mixTotal = sources.reduce((sum, k) => sum + value[k], 0) || 1
  const mixTickers = [...new Set(sources.flatMap((k) => sourceRows(value, k).map((r) => r.ticker)))]
  const mix = (() => {
    const raw = mixTickers.map((ticker) => ({ ticker, share: sources.reduce((sum, k) => sum + value[k] * (sourceRows(value, k).find((r) => r.ticker === ticker)?.pct ?? 0), 0) / mixTotal }))
    const out = raw.map((r) => ({ ...r, pct: Math.floor(r.share) }))
    let left = Math.round(raw.reduce((sum, r) => sum + r.share, 0)) - out.reduce((sum, r) => sum + r.pct, 0)
    for (const r of [...out].sort((x, y) => (y.share % 1) - (x.share % 1))) {
      if (left <= 0) break
      r.pct += 1
      left -= 1
    }
    return out
  })()
  /** What the money is in, by kind of investment */
  const kinds = byAssetClass(mix.map((r) => ({ ticker: r.ticker, pct: r.pct })))
  /** A risk profile comes only from the questionnaire, so it's shown only once Match My Risk Level has been answered */
  const riskStyle = value.mode === 'risk_style' ? value.riskStyle : undefined
  const RISK_POS = { conservative: 17, moderate: 50, aggressive: 83 } as const
  const KIND_KEY: Record<string, string> = { Equity: 'us_stocks', International: 'intl_stocks', 'Fixed Income': 'bonds', 'Real Estate': 'real_estate' }

  const mixView = (
    <div className="space-y-4">
      {/* The questionnaire's answer, on a scale from lower to higher risk */}
      {riskStyle && (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{t('enrollment.core.ed.risk_label')}</p>
            <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{t(`plan.risk.style_${riskStyle}`)}</p>
          </div>
          <div className="relative mt-2 h-2 rounded-full bg-gradient-to-r from-emerald-300 via-amber-300 to-rose-400 dark:from-emerald-500/70 dark:via-amber-500/70 dark:to-rose-500/70" role="img" aria-label={`${t('enrollment.core.ed.risk_label')}: ${t(`plan.risk.style_${riskStyle}`)}`}>
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-2 ring-slate-900 dark:bg-gray-900 dark:ring-white" style={{ left: `${RISK_POS[riskStyle]}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-slate-500 dark:text-gray-400">
            <span>{t('enrollment.core.ed.risk_low')}</span>
            <span>{t('enrollment.core.ed.risk_high')}</span>
          </div>
        </div>
      )}

      {/* Where the money goes, by kind, as one bar with a short key */}
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" role="img" aria-label={kinds.map((k) => `${t(`enrollment.core.ed.kind_${KIND_KEY[k.name] ?? 'other'}`)} ${k.pct}%`).join(', ')}>
          {kinds.map((k) => (
            <span key={k.name} className="h-full" style={{ width: `${k.pct}%`, backgroundColor: ASSET_COLOR[k.name] ?? '#94a3b8' }} />
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600 dark:text-gray-300" aria-hidden>
          {kinds.map((k) => (
            <li key={k.name} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ASSET_COLOR[k.name] ?? '#94a3b8' }} />
              {t(`enrollment.core.ed.kind_${KIND_KEY[k.name] ?? 'other'}`)}
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{`${k.pct}%`}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Everything about the funds lives one tap away, in its own panel */}
      <button
        type="button"
        id="invest-see-lineup"
        onClick={() => openScreen('lineup', 'invest-see-lineup')}
        className="inline-flex min-h-9 items-center gap-1 rounded-md text-[13px] font-semibold text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300"
      >
        {t('enrollment.core.ed.see_lineup')}
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )

  const modeTitle = approaches.find((a) => a.value === value.mode)?.title ?? ''
  /** Match My Risk Level: the questionnaire's answer and a way to take it again */
  const quizRow = (
    <button
      type="button"
      id="invest-quiz"
      onClick={() => openQuiz('invest-quiz')}
      className="flex w-full items-center gap-3 rounded-xl bg-blue-50/60 px-3.5 py-2.5 text-left ring-1 ring-blue-100 transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-blue-500/10 dark:ring-blue-400/20 dark:hover:bg-blue-500/15"
    >
      <Target className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden />
      <span className="min-w-0 flex-1 text-[13px] text-slate-700 dark:text-gray-200">
        {value.riskStyle ? t('enrollment.core.ed.quiz_result', { style: t(`plan.risk.style_${value.riskStyle}`) }) : t('enrollment.core.ed.quiz_prompt')}
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-blue-700 dark:text-blue-300">
        {value.riskStyle ? t('enrollment.core.ed.quiz_retake') : t('plan.inv.take_questionnaire')}
        <ChevronRight className="h-4 w-4" aria-hidden />
      </span>
    </button>
  )

  /** A quiet row that folds a section open or shut */
  const fold = (open: boolean, toggle: () => void, title: string, sub: string, id: string) => (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={id}
      onClick={toggle}
      className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left ring-1 ring-slate-200 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:ring-gray-700 dark:hover:bg-white/5"
    >
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-slate-900 dark:text-white">{title}</span>
        <span className={cn(hint, 'block')}>{sub}</span>
      </span>
      <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-500 transition-transform', open && 'rotate-180')} aria-hidden />
    </button>
  )

  const OPTION_ICON = { plan_selected: Landmark, own: SlidersHorizontal, risk_style: Gauge } as const

  /** Whether the mix adds up: a short status beside the title */
  const status =
    total === 100 ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
        {t('enrollment.core.ed.alloc_ok')}
      </span>
    ) : (
      <span role="status" className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold', total < 100 ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300')}>
        <AlertCircle className="h-3.5 w-3.5" aria-hidden />
        {total < 100 ? t('enrollment.core.ed.alloc_left', { pct: 100 - total }) : t('enrollment.core.ed.alloc_over', { pct: total - 100 })}
      </span>
    )

  /** The mix: one row per fund; Custom Mix adds steppers and remove, and Add a Fund sits in the header so it's always in view */
  const fundsField = (
    <section id="invest-mix-panel" aria-labelledby="invest-mix-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="invest-mix-title" className="sr-only">
          {sources.length > 1 ? t('enrollment.core.ed.mix_for', { source: t(`enrollment.core.${SOURCE_SHORT[src]}`) }) : t('enrollment.core.ed.mix_title')}
        </h3>
        <div className="flex items-center gap-3">
          {status}
          {own && !adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="-mr-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[14px] font-semibold text-blue-700 underline-offset-2 transition-colors hover:text-blue-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:text-blue-200"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t('plan.inv.add_fund')}
            </button>
          )}
        </div>
      </div>
      {/* Why this source's mix differs, when the plan or the risk level picks it */}
      {!own && (
        <p className={cn(hint, 'mt-0.5')}>
          {value.mode === 'plan_selected'
            ? t(`enrollment.core.ed.mix_why_plan_${src}`)
            : t(`enrollment.core.ed.mix_why_risk_${src !== 'preTax' && sourceRisk(value.risk, src) !== value.risk ? src : 'preTax'}`)}
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
        {byAssetClass(rows).map(({ name, pct }) => (
          <span key={name} className="flex items-center gap-1 text-[12px] text-slate-500 dark:text-gray-400">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: ASSET_COLOR[name] ?? '#94a3b8' }} aria-hidden />
            {`${name} ${pct}%`}
          </span>
        ))}
      </div>
      {/* The fund search opens under the header, above the funds it adds to */}
      {own && adding && (
        <div className="mt-2.5 rounded-xl bg-slate-50/70 p-3 ring-1 ring-slate-200 dark:bg-gray-800/40 dark:ring-gray-700">
          <div className="flex items-center gap-2">
            <label className="relative block flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('enrollment.core.ed.search_funds')}
                aria-label={t('enrollment.core.ed.search_funds')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setAdding(false)
                setQuery('')
              }}
              className="inline-flex h-9 shrink-0 items-center rounded-lg px-3 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              {t('enrollment.core.ed.search_close')}
            </button>
          </div>
          <ul className="mt-2 max-h-[200px] divide-y divide-slate-100 overflow-y-auto rounded-lg bg-white ring-1 ring-slate-200 dark:divide-gray-800 dark:bg-gray-900 dark:ring-gray-700">
            {addable.length === 0 ? (
              <li className={cn(hint, 'px-3.5 py-3')}>{t('enrollment.core.ed.search_none')}</li>
            ) : (
              addable.map((c) => (
                <li key={c.ticker}>
                  <button type="button" onClick={() => addFund(c.ticker)} className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 dark:hover:bg-gray-800">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-white">{c.name}</span>
                      <span className="text-[12px] text-slate-500 dark:text-gray-400">{c.ticker} · {c.assetClass}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-blue-700 dark:text-blue-300">
                      <Plus className="h-4 w-4" aria-hidden />
                      {t('enrollment.core.ed.add')}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
      <ul className="mt-2.5 divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-200 dark:divide-gray-800 dark:ring-gray-700">
        {rows.map((r, i) => {
          const meta = fundMeta(r.ticker)
          const name = meta?.name ?? r.ticker
          return (
            <li key={r.ticker} className={cn('flex items-center gap-3 px-4', own ? 'py-2.5' : 'py-2')}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: fundColor(i, isDark) }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-slate-900 dark:text-white" title={name}>{name}</span>
                <span className="block truncate text-[12px] text-slate-500 dark:text-gray-400">{r.ticker}{meta ? ` · ${meta.assetClass}` : ''}</span>
              </span>
              {own ? (
                <span className="flex shrink-0 items-center gap-1">
                  <Stepper value={r.pct} onChange={(v) => setPct(r.ticker, v)} min={0} max={100} step={5} label={`${name} %`} suffix="%" />
                  <button
                    type="button"
                    onClick={() => setRows(value.ownRows[src].filter((x) => x.ticker !== r.ticker))}
                    disabled={value.ownRows[src].length <= 1}
                    aria-label={`${t('enrollment.quick.remove_fund')}: ${name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:invisible dark:hover:bg-gray-800 dark:hover:text-gray-200"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </span>
              ) : (
                <span className="shrink-0 text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{r.pct}%</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )

  /** Plan settings: two switches in one quiet list */
  const settings = (
    <section id="invest-more" aria-label={t('enrollment.core.ed.plan_settings')}>
      <div className="mt-2 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200 dark:divide-gray-800 dark:ring-gray-700">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className={label}>{t('plan.inv.auto_rebalance')}</p>
            <p className={hint}>{t('plan.inv.auto_rebalance_sub')}</p>
          </div>
          <Switch checked={value.autoRebalance} onChange={(v) => onChange({ ...value, autoRebalance: v })} label={t('plan.inv.auto_rebalance')} />
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className={label}>{t('plan.inv.sdb')}</p>
              <p className={hint}>{t('plan.inv.sdb_sub')}</p>
            </div>
            <Switch checked={value.sdb} onChange={(v) => onChange({ ...value, sdb: v })} label={t('plan.inv.sdb')} />
          </div>
          {value.sdb && <p ref={sdbNote} className="mt-2.5 scroll-mb-4 rounded-lg bg-amber-50 px-3 py-2 text-[12px] leading-[1.5] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{t('plan.sdb_funds.note')}</p>}
        </div>
      </div>
    </section>
  )

  /** Custom Mix: a row per source with what goes into it each month, how its funds add up, and Edit (opens its own screen) */
  const sourceCards = ctx && sources.length > 0 && (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 dark:divide-white/10 dark:bg-white/[0.03] dark:ring-white/10">
      {sources.map((k) => {
        const kRows = sourceRows(value, k)
        const kTotal = rowsTotal(kRows)
        const done = kTotal === 100
        const monthly = (ctx.salary * value[k]) / 100 / 12
        const name = t(`enrollment.core.${SOURCE_SHORT[k]}`)
        return (
          <li key={k}>
            <button
              type="button"
              id={`invest-src-${k}`}
              aria-label={`${t('enrollment.core.ed.edit_alloc')}: ${t('enrollment.core.ed.mix_for', { source: name })}`}
              onClick={() => {
                setPick(k)
                openScreen('source', `invest-src-${k}`)
              }}
              className="group/src flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 dark:hover:bg-white/[0.04]"
            >
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', SOURCE_DOT[k])} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-slate-900 dark:text-white">{name}</span>
                <span className="block text-[12px] text-slate-500 dark:text-gray-400">
                  {`$${Math.round(monthly).toLocaleString(ctx.locale)}${t('enrollment.core.unit_month')} · ${t(`enrollment.investment.${SOURCE_TAX[k].key}`)} · ${t('enrollment.core.ed.fund_count', { count: kRows.length })}`}
                </span>
                {/* The source's mix by kind of investment */}
                <span className="mt-1.5 flex h-1.5 w-full max-w-[260px] gap-[1px] overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800" aria-hidden>
                  {byAssetClass(kRows).map(({ name: kind, pct }) => (
                    <span key={kind} className="h-full" style={{ width: `${pct}%`, backgroundColor: ASSET_COLOR[kind] ?? '#94a3b8', minWidth: 3 }} />
                  ))}
                </span>
              </span>
              {/* Where its funds stand: all assigned, or how far off */}
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums',
                  done ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
                )}
                title={done ? t('enrollment.core.ed.alloc_ok') : kTotal < 100 ? t('enrollment.core.ed.alloc_left', { pct: 100 - kTotal }) : t('enrollment.core.ed.alloc_over', { pct: kTotal - 100 })}
              >
                {done ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden /> : <AlertCircle className="h-3 w-3" aria-hidden />}
                {`${kTotal}%`}
                <span className="sr-only">{done ? t('enrollment.core.ed.alloc_ok') : kTotal < 100 ? t('enrollment.core.ed.alloc_left', { pct: 100 - kTotal }) : t('enrollment.core.ed.alloc_over', { pct: kTotal - 100 })}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-blue-600 dark:text-blue-400" aria-hidden>
                {t('enrollment.core.ed.edit_alloc')}
                <ChevronRight className="h-4 w-4 transition-transform group-hover/src:translate-x-0.5" />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  const picked = value.mode

  /** A radio group: Tab lands on the chosen option, arrows move between them, Space or Enter picks. Arrows only move
   * focus, so passing over Match My Risk Level never opens its questions by surprise. */
  const onOptionKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'))
    const i = list.indexOf(document.activeElement as HTMLElement)
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    const next = step !== undefined ? (i + step + list.length) % list.length : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null
    if (i < 0 || next === null) return
    e.preventDefault()
    list[next].focus()
  }

  /** The three ways to invest as one radio group, weighted like the page's buttons: Plan Level Investments first and
   * largest, Customize on Your Own as a plain card, Match My Risk Level as a quiet row with no card.
   * Whichever is chosen wears the soft tint, the thin blue edge and the filled dot. Talking to an advisor opens its own
   * screen, so it sits under the list as a link rather than as a fourth choice. */
  const approachField = (
    <section aria-labelledby="invest-approach-title">
      <h3 id="invest-approach-title" className={sectionTitle}>{t('enrollment.core.ed.approach')}</h3>
      <p className={cn(hint, 'mt-0.5')}>{t('enrollment.core.ed.approach_sub')}</p>
      <div className="mt-3 grid gap-2" role="radiogroup" aria-labelledby="invest-approach-title" onKeyDown={onOptionKey}>
        {approaches.map(({ value: m, title, desc, rank }) => {
          const on = picked === m
          const Icon = OPTION_ICON[m]
          const quiet = rank === 'tertiary'
          return (
            <button
              key={m}
              id={`invest-opt-${m}`}
              type="button"
              role="radio"
              aria-checked={on}
              aria-labelledby={`invest-opt-${m}-t`}
              aria-describedby={`invest-opt-${m}-d`}
              tabIndex={on ? 0 : -1}
              onClick={() => setMode(m)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 motion-reduce:transition-none dark:focus-visible:outline-blue-300',
                'px-3.5', rank === 'primary' ? 'py-3.5' : quiet ? 'py-2.5' : 'py-3',
                // Chosen: a soft tint, a thin blue edge and the filled dot; the strong outline is kept for keyboard focus alone
                on
                  ? 'bg-blue-50/70 ring-1 ring-blue-400 dark:bg-blue-500/10 dark:ring-blue-400/60'
                  : quiet
                    ? 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    : 'bg-white ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300 dark:bg-transparent dark:ring-white/10 dark:hover:bg-white/[0.03] dark:hover:ring-white/20',
              )}
            >
              {quiet ? (
                <Icon className={cn('mx-2.5 h-4 w-4 shrink-0', on ? 'text-blue-700 dark:text-blue-200' : 'text-slate-500 dark:text-gray-400')} aria-hidden />
              ) : (
                <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors', on ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-gray-300')} aria-hidden>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
              )}
              <span className={cn('min-w-0 flex-1', quiet && 'flex flex-wrap items-baseline gap-x-1.5')}>
                <span id={`invest-opt-${m}-t`} className={cn('font-semibold leading-tight text-slate-900 dark:text-white', rank === 'primary' ? 'text-[15px]' : quiet ? 'text-[13px]' : 'text-[14px]', !quiet && 'block')}>{title}</span>
                <span id={`invest-opt-${m}-d`} className={cn('text-[12px] leading-snug text-slate-600 dark:text-gray-300', quiet ? 'inline' : 'mt-0.5 block')}>{desc}</span>
              </span>
              <span className={cn('flex shrink-0 items-center justify-center rounded-full border-2 transition-colors', quiet ? 'h-[18px] w-[18px]' : 'h-5 w-5', on ? 'border-blue-600 dark:border-blue-400' : 'border-slate-300 dark:border-gray-500')} aria-hidden>
                {on && <span className={cn('rounded-full bg-blue-600 dark:bg-blue-400', quiet ? 'h-2 w-2' : 'h-2.5 w-2.5')} />}
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[13px] text-slate-600 dark:text-gray-300">
        <Headset className="h-4 w-4 shrink-0 text-slate-500 dark:text-gray-400" aria-hidden />
        {t('enrollment.core.ed.advisor_prompt')}
        <button
          type="button"
          id="invest-opt-advisor"
          onClick={() => openScreen('advisor', 'invest-opt-advisor')}
          className="inline-flex min-h-9 items-center gap-0.5 rounded-md font-semibold text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300"
        >
          {t('enrollment.core.ed.mode_advisor')}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </p>
    </section>
  )

  /** The chosen option's details, in one panel under the cards */
  const details =
    picked === 'own' ? (
      <div>{sourceCards}</div>
    ) : picked === 'risk_style' ? (
      <div className="space-y-4">
        {quizRow}
        {mixView}
      </div>
    ) : (
      mixView
    )

  /** A next screen's top: a back arrow, its title and one short line */
  const screenHead = (title: string, sub: string | null, onBack: () => void, backLabel: string) => (
    <div className="mb-4 flex items-start gap-2">
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden />
      </button>
      <div className="min-w-0 flex-1 pt-1.5">
        <h3 id="invest-screen-title" ref={screenTitle} tabIndex={-1} className="text-[16px] font-semibold leading-tight text-slate-900 outline-none dark:text-white">
          {title}
        </h3>
        {sub && <p className={cn(hint, 'mt-1')}>{sub}</p>}
      </div>
    </div>
  )
  const backToInvestments = t('plan.risk.back_to_investments')

  // Talk to an Advisor: Sarah's next times, booking and the confirmation, all on this one screen
  if (screen === 'advisor') {
    const booking = bookView !== 'list'
    return (
      <section aria-labelledby="invest-screen-title">
        {screenHead(
          booking ? t('advisor_modal.title_book') : t('enrollment.core.ed.details_advisor'),
          booking ? null : t('enrollment.core.ed.advisor_body', { mix: modeTitle }),
          bookView === 'book' ? () => setBookView('list') : () => setScreen(null),
          bookView === 'book' ? t('advisor_modal.back') : backToInvestments,
        )}
        <AdvisorBookingFlow view={bookView} onView={setBookView} onDone={() => setScreen(null)} />
      </section>
    )
  }

  // Funds and Performance: the plan's lineup with unit values, returns, comparison and the PDF
  if (screen === 'lineup') {
    return (
      <section aria-labelledby="invest-screen-title">
        {screenHead(t('enrollment.core.lineup.title'), t('enrollment.core.lineup.sub'), () => setScreen(null), backToInvestments)}
        <FundLineup />
      </section>
    )
  }

  // Custom Mix: one source's funds; Done comes back once they add up to 100%
  if (screen === 'source' && own) {
    return (
      <section aria-labelledby="invest-screen-title">
        {screenHead(t('enrollment.core.ed.mix_for', { source: t(`enrollment.core.${SOURCE_SHORT[src]}`) }), t('enrollment.core.ed.source_screen_sub'), () => setScreen(null), backToInvestments)}
        {fundsField}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={total !== 100}
            onClick={() => setScreen(null)}
            className="inline-flex h-10 items-center rounded-full bg-blue-600 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('enrollment.core.ed.source_done')}
          </button>
        </div>
      </section>
    )
  }

  // The three options, then what the chosen one means for your money; plan settings folded underneath
  return (
    <div className="space-y-5">
      {approachField}
      <section aria-labelledby="invest-details-title" className="rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.04]">
        <h3 id="invest-details-title" className={sectionTitle}>{picked === 'own' ? t('enrollment.core.ed.details_own') : t('enrollment.core.ed.details_mix')}</h3>
        {picked === 'own' && <p className={cn(hint, 'mt-0.5')}>{t('enrollment.core.ed.sources_hint_own')}</p>}
        <div className="mt-3">{details}</div>
      </section>
      <div>
        {fold(showMore, () => setShowMore((v) => !v), t('enrollment.core.ed.more_options'), `${t('plan.inv.auto_rebalance')} · ${t('plan.inv.sdb')}`, 'invest-more')}
        {showMore && settings}
      </div>
    </div>
  )
}

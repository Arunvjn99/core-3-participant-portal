import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle, Check, ChevronDown, ChevronRight, ChevronUp, DollarSign, Minus, Plus, Search, Shield, Target, TrendingUp, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CYCLES, STYLE_TO_RISK, nextIncreaseDate, type InvestMode } from '@/features/plan/electionsData'
import { RiskQuestionnaire } from '@/features/plan/RiskQuestionnaire'
import { fundCatalog } from '../../investmentCatalog'
import { PLAN_CONFIG, PLAN_LIMITS, employerMatch } from '../../agent/planConfig'
import { splitWhole } from '../../enrollmentMath'
import { AllocationDonut } from '../../components/AllocationDonut'
import { SOURCE_KEYS, activeSources, byAssetClass, clamp, fundColor, fundMeta, round2, rowsTotal, sourceRisk, sourceRows, type Election, type SourceKey } from './model'
import { useTheme } from '@/core/hooks/useTheme'
import { RangeSlider } from '@/design-system/components/RangeSlider'
import { InfoTip, Stepper, Switch } from './ui'

interface Ctx {
  salary: number
  periods: number
  locale: string
  now: number
}

const label = 'text-[13px] font-medium text-slate-900 dark:text-white'
const hint = 'text-[12px] leading-[1.5] text-slate-500 dark:text-gray-400'

function Field({ title, tip, children, aside }: { title: string; tip?: { label: string; text: string }; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className={cn(label, 'flex items-center gap-1')}>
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

const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-gray-400'

const ASSET_COLOR: Record<string, string> = { Equity: '#22c55e', 'Fixed Income': '#3b82f6', International: '#a855f7', 'Real Estate': '#f59e0b' }
const SOURCE_SHORT: Record<SourceKey, string> = { preTax: 'src_pre', roth: 'src_roth', afterTax: 'src_after' }
const SOURCE_TAX: Record<SourceKey, { key: string; badge: string }> = {
  preTax: { key: 'tax_deferred', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  roth: { key: 'tax_free', badge: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  afterTax: { key: 'taxable', badge: 'bg-slate-100 text-slate-600 dark:bg-gray-700 dark:text-gray-300' },
}

const SOURCE_CARDS: { key: SourceKey; card: string; icon: typeof TrendingUp }[] = [
  { key: 'preTax', card: 'pre', icon: TrendingUp },
  { key: 'roth', card: 'roth', icon: Shield },
  { key: 'afterTax', card: 'after', icon: DollarSign },
]

// ── Contribution ──
/** Source colours, the same as the review card's split bar */
const SOURCE_COLOR: Record<SourceKey, string> = { preTax: '#2563eb', roth: '#8b5cf6', afterTax: '#38bdf8' }
/** The tax-split screen's names for each source */
const SOURCE_PAGE_KEY: Record<SourceKey, string> = { preTax: 'pre_tax', roth: 'roth', afterTax: 'after_tax' }
/** The plan's own default split of a contribution */
const PLAN_DEFAULT_SPLIT: Record<SourceKey, number> = { preTax: 60, roth: 40, afterTax: 0 }
const SOURCE_ORDER: SourceKey[] = ['preTax', 'roth', 'afterTax']

/** Each source's share of the contribution, in whole percents that add up to 100 */
function sharesOf(e: Election): Record<SourceKey, number> {
  const total = e.preTax + e.roth + e.afterTax
  if (total <= 0) return { ...PLAN_DEFAULT_SPLIT }
  const raw = SOURCE_ORDER.map((k) => (e[k] / total) * 100)
  const out = raw.map((v) => Math.floor(v))
  let left = 100 - out.reduce((s, v) => s + v, 0)
  for (const i of raw.map((_, i) => i).sort((a, b) => raw[b] - out[b] - (raw[a] - out[a]))) {
    if (left <= 0) break
    out[i] += 1
    left -= 1
  }
  return { preTax: out[0], roth: out[1], afterTax: out[2] }
}

/** A rate of pay split by shares into per-source rates that add back up to the rate exactly */
function ratesOf(rate: number, shares: Record<SourceKey, number>): Record<SourceKey, number> {
  const rates = { preTax: round2((rate * shares.preTax) / 100), roth: round2((rate * shares.roth) / 100), afterTax: round2((rate * shares.afterTax) / 100) }
  const diff = round2(rate - rates.preTax - rates.roth - rates.afterTax)
  if (diff !== 0) {
    const largest = SOURCE_ORDER.reduce((a, b) => (shares[b] > shares[a] ? b : a))
    rates[largest] = round2(rates[largest] + diff)
  }
  return rates
}

export function ContributionEditor({
  value,
  onChange,
  ctx,
  onPendingChange,
}: {
  value: Election
  onChange: (e: Election) => void
  ctx: Ctx
  /** Tells the panel the split doesn't add up to 100% yet, so Done can wait */
  onPendingChange?: (pending: boolean) => void
}) {
  const { t } = useTranslation()
  const money = (v: number) => `$${Math.round(v).toLocaleString(ctx.locale)}`
  const cap = PLAN_CONFIG.match.capPercent
  const [min, max] = PLAN_LIMITS.rate
  /** The rate and how it splits across sources are edited here; the plan follows whenever the split adds up to 100% */
  const [rate, setRate] = useState(() => round2(value.preTax + value.roth + value.afterTax))
  const [shares, setShares] = useState(() => sharesOf(value))
  const [showAdvanced, setShowAdvanced] = useState(value.afterTax > 0)
  const assigned = shares.preTax + shares.roth + shares.afterTax
  const left = Math.max(0, 100 - assigned)
  useEffect(() => {
    onPendingChange?.(assigned !== 100)
  }, [assigned, onPendingChange])
  useEffect(() => () => onPendingChange?.(false), [onPendingChange])

  const push = (nextRate: number, nextShares: Record<SourceKey, number>) => {
    if (nextShares.preTax + nextShares.roth + nextShares.afterTax === 100) onChange({ ...value, unit: 'percent', ...ratesOf(nextRate, nextShares) })
  }
  const setTotal = (target: number) => {
    const next = clamp(round2(target), min, max)
    if (next === rate) return
    setRate(next)
    push(next, shares)
  }
  /** Each slider moves on its own; it can only rise as far as the others leave room, so the split never passes 100% */
  const setShare = (key: SourceKey, v: number) => {
    const set = Math.min(100 - (assigned - shares[key]), Math.max(0, Math.round(v)))
    if (set === shares[key]) return
    const next = { ...shares, [key]: set }
    setShares(next)
    push(rate, next)
  }
  const resetSplit = () => {
    setShares({ ...PLAN_DEFAULT_SPLIT })
    setShowAdvanced(false)
    push(rate, PLAN_DEFAULT_SPLIT)
  }
  /** Hiding After-Tax moves its share back to Pre-Tax */
  const hideAdvanced = () => {
    setShowAdvanced(false)
    if (shares.afterTax > 0) {
      const next = { preTax: shares.preTax + shares.afterTax, roth: shares.roth, afterTax: 0 }
      setShares(next)
      push(rate, next)
    }
  }

  /** Typed total: kept as text while typing, applied whenever it reads as a number in range, tidied on blur */
  const [draft, setDraft] = useState<string | null>(null)
  const typeTotal = (text: string) => {
    setDraft(text)
    const n = parseFloat(text)
    if (Number.isFinite(n) && n >= min && n <= max) setTotal(Math.round(n * 2) / 2)
  }
  const commitDraft = () => {
    if (draft === null) return
    const n = parseFloat(draft)
    if (Number.isFinite(n)) setTotal(Math.round(n * 2) / 2)
    setDraft(null)
  }

  const monthly = Math.round((ctx.salary * rate) / 100 / 12)
  const shareList = SOURCE_ORDER.map((k) => shares[k])
  // Once fully assigned the dollar split adds up to the monthly total exactly; before that each source shows its own part
  const monthlyBy = (assigned === 100 ? splitWhole(monthly, shareList) : shareList.map((s) => Math.round((monthly * s) / 100))) as [number, number, number]
  const monthlyOf = (k: SourceKey) => monthlyBy[SOURCE_ORDER.indexOf(k)]
  // Only pre-tax and Roth are matched
  const matchable = round2((rate * (shares.preTax + shares.roth)) / 100)
  const match = employerMatch(ctx.salary, matchable)
  const fullMatch = employerMatch(ctx.salary, cap)
  const matchedPct = round2(Math.min(matchable, cap))
  /** The total that gets the full match with this split (After-Tax isn't matched), rounded up to a half percent */
  const matchShare = shares.preTax + shares.roth
  const fullMatchRate = matchShare > 0 ? Math.ceil(((cap * 100) / matchShare) * 2) / 2 : null
  /** Two ways to the full match: a higher total, or more of this total in Pre-Tax and Roth (only if the total is at least the match rate) */
  const canRaise = fullMatchRate !== null && fullMatchRate <= max
  const canShare = rate >= cap
  const quickRates = [...new Set([4, ...(fullMatchRate !== null ? [fullMatchRate] : []), 10, 15])].filter((r) => r >= min && r <= max).sort((x, y) => x - y)
  const outOfRange = rate < min || rate > max
  const roundBtn =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/70 disabled:opacity-40 dark:bg-gray-900 dark:text-gray-200 dark:ring-white/15 dark:hover:bg-gray-800'
  const linkBtn = 'rounded-md text-left font-semibold text-blue-700 underline-offset-2 transition-colors hover:text-blue-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:text-blue-200'
  const toggleBtn = 'flex items-center gap-1.5 rounded-md text-[13px] font-semibold text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-300 dark:hover:text-white'

  /** One source: its name, what it means and its share, then the slider and what that share is each month */
  const slider = (key: SourceKey) => {
    const name = t(`enrollment.source_page.${SOURCE_PAGE_KEY[key]}`)
    const amount = monthlyOf(key)
    return (
      <div key={key} className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] font-semibold text-slate-900 dark:text-white">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: SOURCE_COLOR[key] }} aria-hidden />
              {name}
              {key === 'afterTax' && (
                <span className="rounded-full bg-amber-50 px-2 text-[11px] font-semibold leading-5 text-amber-800 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20">
                  {t('enrollment.source_page.advanced')}
                </span>
              )}
            </p>
            <p className="ml-[18px] text-[12px] leading-snug text-slate-500 dark:text-gray-400">{t(`enrollment.source_page.${SOURCE_PAGE_KEY[key]}_hint`)}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[18px] font-extrabold leading-tight tabular-nums text-slate-900 dark:text-white">{shares[key]}%</p>
            <p className="text-[12px] font-semibold tabular-nums text-slate-500 dark:text-gray-400">{`${money(amount)}${t('enrollment.core.unit_month')}`}</p>
          </div>
        </div>
        <RangeSlider
          min={0}
          max={100}
          value={shares[key]}
          onChange={(v) => setShare(key, v)}
          color={SOURCE_COLOR[key]}
          aria-label={name}
          aria-valuetext={`${shares[key]}%, ${money(amount)}${t('enrollment.core.unit_month')}`}
        />
      </div>
    )
  }

  return (
    /* The rate across the top; under it the tax-split screen: the allocation on the left, what it means each month on the
     * right, and what each source means across the foot. On a phone it stacks. */
    <div className="space-y-6">
      {/* Your contribution: the total, typed, stepped or picked */}
      <section aria-labelledby="contribution-total-title" className="rounded-2xl bg-slate-50 px-4 py-4 text-center dark:bg-gray-800/50">
        <div className="flex flex-col items-center gap-2.5">
        <p id="contribution-total-title" className={eyebrow}>{t('enrollment.contribution_page.your_contribution')}</p>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setTotal(rate - 1)} disabled={rate <= min} className={roundBtn} aria-label={t('enrollment.contribution_page.decrease')}>
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <label className="flex h-[52px] w-[120px] cursor-text items-center justify-center gap-1 rounded-xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] ring-1 ring-slate-200 transition-shadow hover:ring-slate-300 focus-within:ring-2 focus-within:ring-blue-500 dark:bg-gray-900 dark:ring-gray-700 dark:hover:ring-gray-600 dark:focus-within:ring-blue-400">
            <span className="sr-only">{t('enrollment.contribution_page.your_contribution')}</span>
            <input
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={0.5}
              value={draft ?? String(rate)}
              onChange={(e) => typeTotal(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitDraft()
                }
              }}
              aria-describedby="contribution-total-range"
              style={{ width: `${Math.max(1, (draft ?? String(rate)).length) + 0.3}ch` }}
              className="bg-transparent text-right text-[32px] font-bold leading-none tracking-[-0.03em] text-blue-600 tabular-nums [appearance:textfield] focus:outline-none dark:text-blue-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="text-[20px] font-semibold leading-none text-slate-400 dark:text-gray-500" aria-hidden>%</span>
          </label>
          <button type="button" onClick={() => setTotal(rate + 1)} disabled={rate >= max} className={roundBtn} aria-label={t('enrollment.contribution_page.increase')}>
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="text-[13px] text-slate-500 dark:text-gray-400">
          <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{money(monthly)}</span> {t('enrollment.contribution_page.per_month_from_pay')}
        </p>
        {/* Quick picks: common rates in one tap, one of them the total that gets the full match with this split */}
        <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label={t('enrollment.core.ed.quick_select')}>
          {quickRates.map((r) => {
            const on = rate === r
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setTotal(r)}
                className={cn(
                  'inline-flex h-7 items-center rounded-full px-3 text-[12px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  on ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300 dark:bg-gray-900 dark:text-gray-200 dark:ring-gray-700',
                )}
              >
                {r === fullMatchRate ? t('enrollment.core.ed.quick_full', { rate: r }) : `${r}%`}
              </button>
            )
          })}
        </div>
        </div>
        <p id="contribution-total-range" className="sr-only">{t('enrollment.core.ed.total_range', { min, max })}</p>
        {outOfRange && <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-600">{t('enrollment.feed.err_rate', { min, max, total: rate })}</p>}
      </section>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Your contribution allocation: how the rate splits across pre-tax, Roth and (optionally) after-tax */}
        <section aria-labelledby="contribution-allocation-title" className="flex min-w-0 flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 id="contribution-allocation-title" className="text-[15px] font-semibold text-slate-900 dark:text-white">{t('enrollment.source_page.your_tax_strategy')}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-blue-700 dark:text-blue-300">
                <Wallet className="h-4 w-4 shrink-0" aria-hidden />
                {t('enrollment.source_page.banner', { pct: rate, amount: monthly.toLocaleString(ctx.locale) })}
              </p>
              <button type="button" onClick={resetSplit} className={cn(linkBtn, 'mt-1.5 text-[12px]')}>
                {t('enrollment.source_page.reset_default')}
              </button>
            </div>
            <AllocationDonut
              segments={SOURCE_ORDER.map((k) => ({ value: shares[k], color: SOURCE_COLOR[k] }))}
              centerValue={`${shares.preTax}%`}
              centerLabel={t('enrollment.source_page.pre_tax')}
              small
              ariaLabel={SOURCE_ORDER.filter((k) => k !== 'afterTax' || shares.afterTax > 0)
                .map((k) => `${shares[k]}% ${t(`enrollment.source_page.${SOURCE_PAGE_KEY[k]}`)}`)
                .join(', ')}
            />
          </div>

          <div className="space-y-5">
            {slider('preTax')}
            {slider('roth')}
            {showAdvanced && <div className="border-t border-slate-100 pt-5 dark:border-gray-800">{slider('afterTax')}</div>}
          </div>

          {/* Running total: never above 100%; until it reaches 100% it says how much is left, and Done waits */}
          <div
            role="status"
            className={cn(
              'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl px-3.5 py-2.5 text-[13px] ring-1',
              left > 0
                ? 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-400/25'
                : 'bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-400/25',
            )}
          >
            <span className="font-semibold tabular-nums">{t('enrollment.source_page.total_line', { total: assigned })}</span>
            <span className="flex items-center gap-1.5">
              {left > 0 ? (
                t('enrollment.source_page.left_to_assign', { left })
              ) : (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden />
                  {t('enrollment.source_page.all_assigned')}
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            {showAdvanced ? (
              <button type="button" onClick={hideAdvanced} className={toggleBtn}>
                <ChevronUp className="h-4 w-4" aria-hidden /> {t('enrollment.source_page.hide_advanced')}
              </button>
            ) : (
              <button type="button" onClick={() => setShowAdvanced(true)} className={toggleBtn}>
                <ChevronDown className="h-4 w-4" aria-hidden /> {t('enrollment.source_page.show_advanced')}
              </button>
            )}
            <button
              type="button"
              onClick={() => document.getElementById('contribution-difference-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className={cn(linkBtn, 'text-[13px]')}
            >
              {t('enrollment.source_page.whats_difference')}
            </button>
          </div>
        </section>

        {/* Your monthly impact: what you put in by source, how the match is worked out, and the month's total */}
        <section aria-labelledby="contribution-impact-title" className="flex flex-col rounded-2xl bg-slate-50 px-5 py-4 dark:bg-gray-800/50" aria-live="polite">
          <p id="contribution-impact-title" className={eyebrow}>{t('enrollment.source_page.monthly_impact_title')}</p>

          <div className="mt-3 flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-slate-600 dark:text-gray-300">{t('enrollment.source_page.you_contribute_label')}</p>
            <p className="text-[20px] font-bold tabular-nums text-slate-900 dark:text-white">{money(monthly)}</p>
          </div>
          <ul className="mt-2 space-y-1.5">
            {SOURCE_ORDER.filter((k) => shares[k] > 0).map((k) => (
              <li key={k} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="flex items-center gap-2 text-slate-600 dark:text-gray-300">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: SOURCE_COLOR[k] }} aria-hidden />
                  {t(`plan.src_${k}`)}
                </span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{money(monthlyOf(k))}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-slate-200/70 pt-4 dark:border-gray-700/70">
            <div className="flex items-baseline justify-between gap-3">
              <p className={eyebrow}>{t('enrollment.source_page.employer_match')}</p>
              <p className="text-[18px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{t('enrollment.source_page.match_amount_monthly', { amount: money(match / 12) })}</p>
            </div>
            <p className={hint}>{t('enrollment.source_page.match_line', { rate: PLAN_CONFIG.match.ratePercent, pct: cap })}</p>
            <dl className="mt-2.5 space-y-1.5 text-[13px]">
              {[
                { label: t('enrollment.source_page.mb_pay'), value: money(ctx.salary / 12), tone: 'text-slate-900 dark:text-white' },
                { label: t('enrollment.source_page.mb_matched', { pct: matchedPct }), value: money((ctx.salary * matchedPct) / 100 / 12), tone: 'text-slate-900 dark:text-white' },
                { label: t('enrollment.source_page.mb_rate', { rate: PLAN_CONFIG.match.ratePercent }), value: `+${money(match / 12)}`, tone: 'text-emerald-700 dark:text-emerald-400' },
                { label: t('enrollment.source_page.mb_year'), value: money(match), tone: 'font-bold text-slate-900 dark:text-white' },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-500 dark:text-gray-400">{row.label}</dt>
                  <dd className={cn('font-semibold tabular-nums', row.tone)}>{row.value}</dd>
                </div>
              ))}
            </dl>
            {/* Short of the full match: one note, beside the numbers it explains, with how much is missed and how to fix it */}
            {match < fullMatch && (
              <p className="mt-3 text-[12px] font-semibold leading-snug text-amber-700 dark:text-amber-400">
                {t(`enrollment.core.ed.match_short_${canRaise && canShare ? 'both' : canRaise ? 'rate' : canShare ? 'split' : 'move'}`, {
                  amount: money(fullMatch - match),
                  rate: fullMatchRate,
                  share: Math.ceil((cap * 100) / rate),
                })}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-slate-200/70 pt-4 dark:border-gray-700/70 md:mt-auto">
            <p className={eyebrow}>{t('enrollment.source_page.total_investment')}</p>
            <p className="tabular-nums">
              <span className="text-[22px] font-extrabold leading-none text-slate-900 dark:text-white">{money(monthly + match / 12)}</span>
              <span className="ml-1 text-[13px] text-slate-500 dark:text-gray-400">{t('enrollment.source_page.per_month')}</span>
            </p>
          </div>
        </section>
      </div>

      {/* Understanding the difference: each source in three short points */}
      <section aria-labelledby="contribution-difference-title" className="scroll-mt-4">
        <h3 id="contribution-difference-title" className="text-[14px] font-semibold text-slate-900 dark:text-white">{t('enrollment.source_page.understanding_title')}</h3>
        <ul className="mt-2.5 grid gap-3 md:grid-cols-3">
          {SOURCE_CARDS.map(({ key, card, icon: Icon }) => (
            <li key={key} className="rounded-xl px-3.5 py-2.5 ring-1 ring-slate-200 dark:ring-gray-700">
              <p className="flex items-center gap-2.5 text-[14px] font-semibold text-slate-900 dark:text-white">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                {t(`enrollment.source_page.card_${card}_title`)}
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {[1, 2, 3].map((n) => (
                  <li key={n} className="flex items-start gap-1.5 text-[12px] leading-snug text-slate-600 dark:text-gray-300">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.5} aria-hidden />
                    {t(`enrollment.source_page.card_${card}_p${n}`)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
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
  const [stepMin, stepMax] = PLAN_LIMITS.autoAmount
  const [capMin, capMax] = PLAN_LIMITS.autoCap
  const sliderValue = 'text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white'
  const sliderEnds = 'mt-1.5 flex justify-between text-[12px] tabular-nums text-slate-500 dark:text-gray-400'

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-4 dark:bg-gray-800/50">
        <div>
          <p className={label}>{t('enrollment.core.ed.auto_title')}</p>
          <p className={cn(hint, 'mt-0.5')}>{a.enabled ? t('enrollment.core.ed.auto_on', { amount: a.amount.preTax, max: a.cap.preTax, date: next }) : t('enrollment.core.ed.auto_off')}</p>
        </div>
        <Switch checked={a.enabled} onChange={(v) => setAuto({ enabled: v })} label={t('enrollment.core.ed.auto_title')} />
      </div>

      <AnimatePresence initial={false}>
        {a.enabled && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="space-y-6 overflow-hidden">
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

            {sources.map((k) => (
              <div key={k} className="space-y-4">
                {sources.length > 1 && <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-400">{t(`plan.src_${k}`)}</p>}
                <Field title={t('enrollment.core.ed.raise_by')} aside={<span className={sliderValue}>{`+${a.amount[k]}%`}</span>}>
                  <RangeSlider
                    min={stepMin}
                    max={stepMax}
                    step={1}
                    value={a.amount[k]}
                    color="#059669"
                    onChange={(n) => setAuto({ amount: a.sourceWise ? { ...a.amount, [k]: n } : { preTax: n, roth: n } })}
                    aria-label={sources.length > 1 ? `${t(`plan.src_${k}`)}: ${t('enrollment.core.ed.raise_by')}` : t('enrollment.core.ed.raise_by')}
                    aria-valuetext={`+${a.amount[k]}%`}
                  />
                  <div className={sliderEnds} aria-hidden><span>{`+${stepMin}%`}</span><span>{`+${stepMax}%`}</span></div>
                </Field>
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
            ))}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Investments ──
export function InvestmentsEditor({ value, onChange, onQuizChange, ctx }: { value: Election; onChange: (e: Election) => void; /** Tells the panel the questionnaire is running, so it can hide its own buttons */ onQuizChange?: (open: boolean) => void; ctx?: Ctx }) {
  const { t } = useTranslation()
  const isDark = useTheme().resolvedMode === 'dark'
  const [query, setQuery] = useState('')
  const [quiz, setQuiz] = useState(false)
  /** Custom Mix: the fund search opens from the foot of the list, only when wanted */
  const [adding, setAdding] = useState(false)
  /** The brokerage note appears under its switch: bring it fully into view so it never sits cut off at the panel's edge */
  const sdbNote = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (value.sdb) sdbNote.current?.scrollIntoView({ block: 'nearest' })
  }, [value.sdb])
  useEffect(() => {
    onQuizChange?.(quiz)
    return () => onQuizChange?.(false)
  }, [quiz, onQuizChange])
  const sources = activeSources(value)
  const [pick, setPick] = useState<SourceKey>(sources[0] ?? 'preTax')
  /** Each source has its own mix: this is the one shown and edited below */
  const src = sources.includes(pick) ? pick : (sources[0] ?? 'preTax')
  const rows = sourceRows(value, src)
  const total = rowsTotal(rows)
  const approaches: { value: InvestMode; title: string; desc: string }[] = [
    { value: 'plan_selected', title: t('enrollment.core.ed.mode_plan'), desc: t('enrollment.core.ed.mode_plan_d') },
    { value: 'own', title: t('enrollment.core.ed.mode_own'), desc: t('enrollment.core.ed.mode_own_d') },
    { value: 'risk_style', title: t('enrollment.core.ed.mode_risk'), desc: t('enrollment.core.ed.mode_risk_d') },
  ]
  const setMode = (m: InvestMode) => {
    // Custom Mix starts from what each source holds now
    onChange({ ...value, mode: m, ownRows: m === 'own' && value.mode !== 'own' ? (Object.fromEntries(SOURCE_KEYS.map((k) => [k, sourceRows(value, k).map((r) => ({ ...r }))])) as Election['ownRows']) : value.ownRows })
    // Matching a risk level starts with the questionnaire, unless it has already been answered
    if (m === 'risk_style' && value.mode !== 'risk_style' && !value.riskStyle) setQuiz(true)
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

  const sectionTitle = 'text-[14px] font-semibold text-slate-900 dark:text-white'

  /** The three ways to invest, side by side; the questionnaire sits under them when matching a risk level */
  const approachField = (
    <section aria-labelledby="invest-approach-title">
      <h3 id="invest-approach-title" className={sectionTitle}>{t('enrollment.core.ed.approach')}</h3>
      <div className="mt-2.5 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-labelledby="invest-approach-title">
        {approaches.map(({ value: m, title, desc }) => {
          const on = value.mode === m
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMode(m)}
              className={cn(
                'flex h-full flex-col items-start gap-1.5 rounded-xl px-3.5 py-3 text-left ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                on ? 'bg-blue-50/60 ring-2 ring-blue-600 dark:bg-blue-500/10 dark:ring-blue-400' : 'bg-white ring-slate-200 hover:ring-slate-300 dark:bg-transparent dark:ring-gray-700 dark:hover:ring-gray-600',
              )}
            >
              <span className="flex items-center gap-2">
                <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-full ring-1', on ? 'bg-blue-600 ring-blue-600' : 'bg-white ring-slate-300 dark:bg-transparent dark:ring-gray-600')} aria-hidden>
                  {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
                <span className="text-[14px] font-semibold text-slate-900 dark:text-white">{title}</span>
              </span>
              <span className={hint}>{desc}</span>
            </button>
          )
        })}
      </div>
      {value.mode === 'risk_style' && (
        <button
          type="button"
          onClick={() => setQuiz(true)}
          className="mt-2 flex w-full items-center gap-3 rounded-xl bg-blue-50/60 px-3.5 py-2.5 text-left ring-1 ring-blue-100 transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-blue-500/10 dark:ring-blue-400/20 dark:hover:bg-blue-500/15"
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
      )}
    </section>
  )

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
    <section id="invest-mix-panel" role={sources.length > 1 ? 'tabpanel' : undefined} aria-labelledby="invest-mix-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="invest-mix-title" className={sectionTitle}>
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
    <section aria-labelledby="invest-settings-title">
      <h3 id="invest-settings-title" className={sectionTitle}>{t('enrollment.core.ed.plan_settings')}</h3>
      <div className="mt-2.5 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200 dark:divide-gray-800 dark:ring-gray-700">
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

  /** One tile per source, each showing its own mix; picking a tile shows (and in Custom Mix, edits) that source's funds */
  const sourceCards = ctx && sources.length > 0 && (
    <section aria-labelledby="invest-sources-title">
      <h3 id="invest-sources-title" className={sectionTitle}>{t('enrollment.core.ed.your_sources')}</h3>
      {sources.length > 1 && <p className={cn(hint, 'mt-0.5')}>{t(own ? 'enrollment.core.ed.sources_hint_own' : 'enrollment.core.ed.sources_hint')}</p>}
      <div role="tablist" aria-labelledby="invest-sources-title" className={cn('mt-2.5 grid gap-2', sources.length === 3 ? 'sm:grid-cols-3' : sources.length === 2 ? 'sm:grid-cols-2' : '')}>
        {sources.map((k) => {
          const on = k === src
          const kRows = sourceRows(value, k)
          const kTotal = rowsTotal(kRows)
          const monthly = (ctx.salary * value[k]) / 100 / 12
          const tax = SOURCE_TAX[k]
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="invest-mix-panel"
              onClick={() => setPick(k)}
              className={cn(
                'flex flex-col rounded-xl px-3.5 py-2.5 text-left ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                on ? 'bg-blue-50/60 ring-2 ring-blue-600 dark:bg-blue-500/10 dark:ring-blue-400' : 'bg-white ring-slate-200 hover:ring-slate-300 dark:bg-transparent dark:ring-gray-700 dark:hover:ring-gray-600',
              )}
            >
              <span className="flex w-full items-center gap-1.5">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', SOURCE_DOT[k])} aria-hidden />
                <span className="truncate text-[13px] font-semibold text-slate-700 dark:text-gray-200">{t(`enrollment.core.${SOURCE_SHORT[k]}`)}</span>
                {own && kTotal !== 100 && (
                  <>
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                    <span className="sr-only">{kTotal < 100 ? t('enrollment.core.ed.alloc_left', { pct: 100 - kTotal }) : t('enrollment.core.ed.alloc_over', { pct: kTotal - 100 })}</span>
                  </>
                )}
                {own && <span className="ml-auto shrink-0 text-[12px] font-medium text-blue-600 dark:text-blue-400">{on ? t('enrollment.core.ed.editing') : t('enrollment.core.ed.edit_alloc')}</span>}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white">{`$${Math.round(monthly).toLocaleString(ctx.locale)}${t('enrollment.core.unit_month')}`}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', tax.badge)}>{t(`enrollment.investment.${tax.key}`)}</span>
              </span>
              <span className="mt-2 flex h-1.5 w-full gap-[1px] overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800" aria-hidden>
                {byAssetClass(kRows).map(({ name, pct }) => (
                  <span key={name} className="h-full" style={{ width: `${pct}%`, backgroundColor: ASSET_COLOR[name] ?? '#94a3b8', minWidth: 3 }} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )

  return (
    <div className="space-y-7">
      {approachField}
      {settings}
      {sourceCards}
      {fundsField}
    </div>
  )
}

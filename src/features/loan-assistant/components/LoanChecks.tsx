import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, ChevronDown, CirclePause, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { usd } from '@/features/transactions/tx/txData'
import { LOAN_CHECKS, type LoanState } from '../assistantStore'
import type { LoanCheckId } from '../services/planService'
import { stateOf, type CheckState } from '../orbState'

/** What a check found, in a few words, once it is back */
function useFound(s: LoanState) {
  const { t, i18n } = useTranslation()
  const f = s.facts
  const list = (items: string[]) => new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(items)
  return (c: LoanCheckId, state: CheckState): { value?: string; sub?: string } => {
    if (!f) return {}
    const stop = s.stop
    if (state === 'paused') return { value: t('assist.ws.found.paused') }
    if (state === 'failed') {
      if (stop?.reason === 'conflict') return { value: t('assist.ws.found.conflict', { profile: t(`profile.d.payroll_${stop.profile}`).toLowerCase(), payroll: t(`profile.d.payroll_${stop.payroll}`).toLowerCase() }) }
      if (stop?.reason === 'missing') return { value: t('assist.ws.found.missing') }
      if (stop?.reason === 'not_available') return { value: stop.why === 'max_loans' ? t('assist.ws.found.max_loans', { open: stop.openLoans, max: stop.maxLoans }) : t('assist.ws.found.too_little') }
      if (stop?.reason === 'declined') return { value: t('assist.ws.found.declined') }
      return {}
    }
    if (state !== 'ok') return {}
    switch (c) {
      case 'offered':
        return { value: list(f.types.map((x) => t(`assist.type_short.${x.id}`))), sub: t('assist.ws.plan', { name: f.planName, id: f.planId }) }
      case 'limit':
        return {
          value: t('assist.ws.found.limit', { min: usd(f.minAmount), max: usd(f.available) }),
          sub: f.outstanding > 0 ? t('assist.ws.found.limit_sub', { limit: usd(f.limit), owed: usd(f.outstanding) }) : t('assist.ws.found.limit_vested', { vested: usd(f.vested) }),
        }
      case 'existing':
        return { value: f.openLoans ? t('assist.ws.found.existing', { open: f.openLoans, max: f.maxLoans }) : t('assist.ws.found.existing_none') }
      case 'terms':
        return {
          value: t('assist.ws.found.terms_short', {
            rate: `${f.ratePct}%`,
            years: Math.max(...f.types.flatMap((x) => x.termsMonths)) / 12,
            fees: usd(f.fees.reduce((n, x) => n + x.amount, 0), true),
          }),
          sub: list(f.types.map((x) => t('assist.ws.found.type_years', { type: t(`assist.type_short.${x.id}`), count: Math.max(...x.termsMonths) / 12 }))),
        }
      case 'pay_schedule':
        return { value: f.payFrequency ? t('assist.ws.found.pay', { pay: t(`profile.d.payroll_${f.payFrequency}`) }) : undefined, sub: t('assist.ws.found.pay_sub') }
      case 'payout':
        return { value: t('assist.ws.found.payout_short', { bank: `${f.payout.bankName} ••${f.payout.last4}` }), sub: t('assist.ws.found.payout_sub', { days: f.processingDays }) }
      case 'documents': {
        const L = s.lookup
        if (!L) return {}
        const key = L.signatureRequired ? (L.spousalConsentRequired ? 'docs_both' : 'docs_sign') : L.spousalConsentRequired ? 'docs_spouse' : 'docs_none'
        return { value: t(`assist.ws.found.${key}`) }
      }
    }
  }
}

/**
 * Everything the assistant checked, kept to one line the way the one-click enrollment shows "Getting Your Plan Ready":
 * the check it's on while working ("Your open loans (3 of 7)"), then "Your plan is checked." with what each check
 * found behind Details. If a check stops or waits on the participant, the list opens in full so they can see why.
 */
export function CheckList({ s }: { s: LoanState }) {
  const { t } = useTranslation()
  const found = useFound(s)
  const [open, setOpen] = useState(false)
  const ok = s.checks.done
  const running = s.stage === 'lookup' || s.stage === 'idle'
  const problem = !!s.checks.failedAt || !!s.checks.pausedAt
  const current = LOAN_CHECKS[Math.min(ok, LOAN_CHECKS.length - 1)]
  const showList = problem || open
  const listId = useId()

  const list = (
    <ul className="space-y-2.5">
      {LOAN_CHECKS.map((c, i) => {
        const state = stateOf(s, c, i)
        const { value, sub } = found(c, state)
        return (
          <li key={c} className="flex items-center gap-2.5">
            <Mark state={state} />
            {/* One line: the check on the left, what it found on the right; the detail is in its tooltip */}
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4" title={sub}>
              <p className={cn('min-w-0 truncate text-[13px] leading-snug', state === 'waiting' ? 'text-muted-foreground' : 'text-card-foreground')}>
                {t(`assist.check.${c}`)}
                <span className="sr-only">{`, ${t(`assist.ws.check_${state}`)}`}</span>
              </p>
              {value && (
                <p
                  className={cn(
                    'min-w-0 text-right text-[13px] font-semibold leading-snug',
                    state === 'failed' ? 'text-amber-800 dark:text-amber-300' : 'truncate text-card-foreground',
                  )}
                >
                  {value}
                  {sub && <span className="sr-only">{`. ${sub}`}</span>}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div
        className={cn(
          'flex min-h-12 items-center gap-2.5 bg-[linear-gradient(90deg,#EEF4FF_0%,#F3F8FF_55%,#F0F9FF_100%)] px-4 py-2 dark:bg-[linear-gradient(90deg,rgba(96,165,250,0.12)_0%,rgba(96,165,250,0.06)_55%,rgba(56,189,248,0.06)_100%)]',
          showList ? 'rounded-t-2xl' : 'rounded-2xl',
        )}
      >
        <Mark state={running ? 'running' : s.checks.failedAt ? 'failed' : s.checks.pausedAt ? 'paused' : 'ok'} />
        <p className="min-w-0 flex-1 truncate text-[13.5px] text-card-foreground" aria-live="polite">
          {running ? (
            <>
              <span className="la-shimmer font-semibold">{t(`assist.check.${current}`)}</span>
              <span className="ml-1.5 text-[12px] tabular-nums text-muted-foreground">{t('assist.ws.check_count', { n: Math.min(ok + 1, LOAN_CHECKS.length), total: LOAN_CHECKS.length })}</span>
            </>
          ) : problem ? (
            <>
              <span className="font-semibold">{t('assist.ws.check_stopped')}</span>
              <span className="ml-1.5 text-[12px] tabular-nums text-muted-foreground">{t('assist.ws.checked_count', { done: ok, count: LOAN_CHECKS.length })}</span>
            </>
          ) : (
            <span className="font-semibold">{t('assist.ws.check_ready')}</span>
          )}
        </p>
        {!running && !problem && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"
          >
            {t('assist.ws.check_details')}
            <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {showList && (
        <div id={listId} className="border-t border-border px-4 py-3.5">
          {list}
        </div>
      )}
    </div>
  )
}

export function Mark({ state }: { state: CheckState }) {
  const base = 'mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full'
  if (state === 'ok')
    return (
      <span aria-hidden className={cn(base, 'bg-emerald-600 text-white dark:bg-emerald-500')}>
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    )
  if (state === 'running') return <Loader2 aria-hidden className="mt-px h-5 w-5 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
  if (state === 'failed') return <AlertTriangle aria-hidden className="mt-px h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
  if (state === 'paused') return <CirclePause aria-hidden className="mt-px h-5 w-5 shrink-0 text-primary" />
  return (
    <span aria-hidden className={cn(base)}>
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
    </span>
  )
}

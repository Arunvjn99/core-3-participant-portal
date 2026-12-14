import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ArrowLeft, Check, Copy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { BODY_TEXT, HEADING, MUTED_TEXT, PILL_PRIMARY, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { buildTimeline, type TrackedTransaction } from '../../tracking/timeline'
import { ON_FILE, txDate, txPlan, usd } from '../txData'
import { trackedLabel } from './centerData'
import { CenterCard, ConfirmLine, StatusPill } from './centerParts'

/** Stages a request can still be cancelled from: nothing has been paid out or traded yet */
const CANCELLABLE = ['submitted', 'under_review', 'docs_verified']

type Dot = 'done' | 'current' | 'upcoming' | 'cancelled'
interface ActivityItem {
  key: string
  title: string
  detail?: string
  date: string
  dot: Dot
}

/**
 * One request, the way a payments dashboard shows a transaction: the amount and where it stands up top, every
 * stage with its date down the left, and the facts (tracking number, how it's paid, dates, alerts) down the right.
 * Cancel sits in the header while nothing has moved yet.
 */
export default function RequestDetail() {
  const { t } = useTranslation()
  const { id } = useParams()
  const now = useNow()
  const tx = useTransactionTracker((s) => s.items.find((i) => i.id === id))
  const cancel = useTransactionTracker((s) => s.cancel)
  const [confirming, setConfirming] = useState(false)
  const timeline = useMemo(() => (tx ? buildTimeline(tx, now) : null), [tx, now])

  if (!tx || !timeline) {
    return (
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <BackLink />
        <CenterCard className="mt-5">
          <p className={cn('text-[14px]', BODY_TEXT)}>{t('tx.common.done_missing')}</p>
          <Link to="/transactions" className={cn(PILL_PRIMARY, 'mt-4 px-6')}>
            {t('tx.common.center')}
          </Link>
        </CenterCard>
      </div>
    )
  }

  const current = timeline.steps[timeline.currentIndex]
  const cancelled = tx.cancelledAt != null
  const canCancel = !cancelled && !timeline.complete && CANCELLABLE.includes(current.key)
  const label = trackedLabel(t, tx)
  const payout = payoutOf(t, tx)
  const status = cancelled
    ? { tone: 'slate' as const, text: t('tx.center.status_cancelled') }
    : timeline.complete
      ? { tone: 'green' as const, text: t('tx.center.status_done') }
      : { tone: 'blue' as const, text: t(`tracking.stage.${current.key}`) }

  const activity: ActivityItem[] = cancelled
    ? [
        ...timeline.steps
          .filter((s) => s.at <= (tx.cancelledAt as number))
          .map((s) => ({ key: s.key, title: t(`tracking.stage.${s.key}`), date: txDate(s.at, false), dot: 'done' as const })),
        { key: 'cancelled', title: t('tx.center.activity_cancelled'), date: txDate(tx.cancelledAt as number, false), dot: 'cancelled' },
      ]
    : timeline.steps.map((s) => ({
        key: s.key,
        title: t(`tracking.stage.${s.key}`),
        detail: s.state === 'current' && s.detailKey ? t(`tracking.detail.${s.detailKey}`) : undefined,
        date: s.state === 'upcoming' ? t('tx.center.expected_on', { date: txDate(s.at, false) }) : txDate(s.at, false),
        dot: s.state,
      }))

  const channels = (tx.alerts ?? []).map((c) => t(`tx.common.alerts_${c}`))
  const endLabel = cancelled ? t('tx.center.status_cancelled') : timeline.complete ? t('tx.center.d_completed') : t('tx.center.d_expected')
  const endDate = txDate(cancelled ? (tx.cancelledAt as number) : timeline.expectedAt)

  return (
    <div className="w-full pb-6 pt-2 lg:pt-3" data-page="request-detail">
      <BackLink />

      {/* The amount and where it stands, like a transaction header */}
      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={cn('text-[30px] font-bold leading-tight tracking-tight tabular-nums', HEADING)}>{tx.amount != null ? usd(tx.amount, true) : label}</h1>
            <StatusPill tone={status.tone}>
              {timeline.complete && !cancelled && <Check aria-hidden className="mr-1 h-3 w-3" strokeWidth={3} />}
              {status.text}
            </StatusPill>
          </div>
          <p className={cn('mt-1 text-[15px]', BODY_TEXT)}>{[tx.amount != null ? label : null, payout?.short ?? txPlan().name].filter(Boolean).join(' · ')}</p>
        </div>
        {canCancel && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={cn(PILL_SECONDARY, 'h-10 px-5 text-[14px]')}>
            {t('tx.center.cancel')}
          </button>
        )}
      </header>
      {confirming && (
        <ConfirmLine
          text={t('tx.center.cancel_confirm')}
          keep={t('tx.center.cancel_keep')}
          yes={t('tx.center.cancel_yes')}
          onKeep={() => setConfirming(false)}
          onYes={() => {
            cancel(tx.id)
            setConfirming(false)
          }}
        />
      )}

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Every stage, with its date */}
        <CenterCard className="self-start">
          <div className="mb-2 flex items-baseline justify-between gap-4">
            <h2 className={cn('text-[17px] font-bold', HEADING)}>{t('tx.center.activity_title')}</h2>
            {!cancelled && !timeline.complete && (
              <p className={cn('text-[13px]', MUTED_TEXT)}>{t('tx.center.expected_on', { date: txDate(timeline.expectedAt, false) })}</p>
            )}
          </div>
          <ol>
            {activity.map((a, i) => (
              <ActivityRow key={a.key} item={a} first={i === 0} last={i === activity.length - 1} />
            ))}
          </ol>
          {!cancelled && !timeline.complete && !canCancel && <p className={cn('mt-3 text-[12px]', MUTED_TEXT)}>{t('tx.center.cancel_too_late')}</p>}
        </CenterCard>

        {/* The facts */}
        <CenterCard className="self-start">
          <h2 className={cn('mb-4 text-[17px] font-bold', HEADING)}>{t('tx.center.details')}</h2>
          <dl className="space-y-4">
            {tx.ref && (
              <Fact label={t('tx.common.ref')}>
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono text-[14px] font-semibold tracking-wide">{tx.ref}</span>
                  <CopyButton text={tx.ref} />
                </span>
              </Fact>
            )}
            <Fact label={t('tx.center.d_type')}>{label}</Fact>
            {tx.amount != null && <Fact label={t('tx.center.col_amount')}>{usd(tx.amount, true)}</Fact>}
            {payout && (
              <Fact label={t('tx.center.d_paid')}>
                {payout.title}
                <span className={cn('block text-[13px] font-normal', MUTED_TEXT)}>{payout.short}</span>
              </Fact>
            )}
            <Fact label={t('tx.center.d_submitted')}>{txDate(tx.submittedAt)}</Fact>
            <Fact label={endLabel}>{endDate}</Fact>
            <Fact label={t('tx.common.alerts_title')}>{channels.length > 0 ? channels.join(t('tx.common.and')) : t('tx.center.d_alerts_off')}</Fact>
            <Fact label={t('tx.center.d_plan')}>{txPlan().name}</Fact>
          </dl>
          <p className={cn('mt-5 border-t border-slate-200/80 pt-4 text-[13px] dark:border-white/10', BODY_TEXT)}>
            {t('tx.center.d_help')}{' '}
            <Link to="/advisor" className={TEXT_LINK}>
              {t('tx.center.talk_advisor')}
            </Link>
          </p>
        </CenterCard>
      </div>
    </div>
  )
}

function BackLink() {
  const { t } = useTranslation()
  return (
    <Link to="/transactions" className={cn(TEXT_LINK, 'text-[14px]')}>
      <ArrowLeft aria-hidden className="h-4 w-4" />
      {t('tx.common.center')}
    </Link>
  )
}

/** How the money reaches the participant, for loans and withdrawals */
function payoutOf(t: TFunction, tx: TrackedTransaction) {
  if (!tx.method || (tx.type !== 'loan' && tx.type !== 'withdrawal')) return null
  if (tx.method === 'eft') return { title: t('tx.common.eft'), short: t('tx.common.eft_desc', { bank: ON_FILE.bank.name, last4: ON_FILE.bank.last4 }) }
  const a = ON_FILE.address
  return { title: t('tx.common.check'), short: t('tx.common.check_desc', { address: `${a.line1}, ${a.city}, ${a.state} ${a.zip}` }) }
}

/** A stage on a thin rail: filled when done, ringed while it's happening, hollow when still to come */
function ActivityRow({ item, first, last }: { item: ActivityItem; first: boolean; last: boolean }) {
  const muted = item.dot === 'upcoming'
  return (
    <li className="flex gap-4" aria-current={item.dot === 'current' ? 'step' : undefined}>
      <div className="relative flex w-3 shrink-0 justify-center">
        <span
          aria-hidden
          className={cn('absolute w-px bg-slate-300 dark:bg-white/20', first ? 'top-[22px]' : 'top-0', last ? 'h-[22px]' : 'bottom-0', first && last && 'hidden')}
        />
        <span
          aria-hidden
          className={cn(
            'relative mt-[17px] h-2.5 w-2.5 rounded-full',
            item.dot === 'done' && 'bg-emerald-500',
            item.dot === 'current' && 'bg-blue-600 ring-4 ring-blue-100 dark:bg-blue-400 dark:ring-blue-400/25',
            item.dot === 'upcoming' && 'border-2 border-slate-300 bg-surface-card dark:border-white/25',
            item.dot === 'cancelled' && 'bg-red-500',
          )}
        />
      </div>
      <div className={cn('flex min-w-0 flex-1 items-start justify-between gap-4 py-3', !first && 'border-t border-slate-200/80 dark:border-white/10')}>
        <div className="min-w-0">
          <p className={cn('text-[14px]', muted ? cn('font-medium', MUTED_TEXT) : cn('font-semibold', HEADING), item.dot === 'cancelled' && 'text-red-700 dark:text-red-300')}>
            {item.title}
          </p>
          {item.detail && <p className={cn('mt-0.5 text-[13px] leading-snug', BODY_TEXT)}>{item.detail}</p>}
        </div>
        <p className={cn('shrink-0 whitespace-nowrap text-[13px] tabular-nums', muted ? MUTED_TEXT : BODY_TEXT)}>{item.date}</p>
      </div>
    </li>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={cn('text-[13px] font-semibold', HEADING)}>{label}</dt>
      <dd className={cn('mt-0.5 text-[14px]', BODY_TEXT)}>{children}</dd>
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const copy = useCallback(() => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }, [text])
  return (
    <button type="button" onClick={copy} aria-label={copied ? t('tx.common.copied') : t('tx.common.copy')} className={cn(TEXT_LINK, 'text-[13px]')}>
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? t('tx.common.copied') : t('tx.common.copy')}
    </button>
  )
}

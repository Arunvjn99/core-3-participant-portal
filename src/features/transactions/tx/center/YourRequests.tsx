import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowLeftRight, Banknote, ChevronDown, ChevronRight, HandCoins, ListChecks, Scale, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, DIVIDE, HEADING, MUTED_TEXT, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useTrackedTransactions } from '../../tracking/useTrackedTransactions'
import type { TrackedTransaction, TransactionTimeline as Timeline } from '../../tracking/timeline'
import { useTxFlowStore, type TxDraft, type TxFlowId } from '../txFlowStore'
import { resumePath } from '../txSteps'
import { txDate, usd } from '../txData'
import { chipCount, toggleChip } from '../txStyles'
import { CenterCard, CenterCardHeader, ConfirmLine } from './centerParts'
import { trackedLabel } from './centerData'

/** Rows shown before View All, so the actions below stay in sight */
const VISIBLE = 3

const TYPE_ICON: Record<TxFlowId, LucideIcon> = {
  loan: HandCoins,
  withdrawal: Banknote,
  transfer: ArrowLeftRight,
  rebalance: Scale,
  rollover: ArrowDownToLine,
}

type Tab = 'submitted' | 'drafts'

/**
 * What the participant has sent and what they started but didn't send, on two tabs. Each submitted request shows
 * its stage and expected date in one line and opens its own page (timeline, details, Cancel). Drafts say which step
 * they reached, with Resume and a confirmed Discard.
 * Renders nothing when there is nothing to show.
 */
export function YourRequests() {
  const { t } = useTranslation()
  const tracked = useTrackedTransactions()
  const drafts = useTxFlowStore((s) => s.drafts)
  const draftList = (Object.entries(drafts) as [TxFlowId, TxDraft][]).sort((a, b) => b[1].updatedAt - a[1].updatedAt)
  const [picked, setPicked] = useState<Tab | null>(null)
  const [showAll, setShowAll] = useState(false)

  if (tracked.length + draftList.length === 0) return null

  const counts: Record<Tab, number> = { submitted: tracked.length, drafts: draftList.length }
  // Fall back to whichever tab has something, e.g. after the last draft is discarded
  const tab: Tab = picked && counts[picked] > 0 ? picked : counts.submitted > 0 ? 'submitted' : 'drafts'
  const total = counts[tab]
  const limit = showAll ? total : VISIBLE
  const both = counts.submitted > 0 && counts.drafts > 0

  return (
    <CenterCard>
      <CenterCardHeader
        Icon={ListChecks}
        title={t('tx.center.requests_title')}
        right={
          both ? (
            <div role="tablist" aria-label={t('tx.center.requests_title')} className="flex gap-1.5">
              {(['submitted', 'drafts'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => {
                    setPicked(k)
                    setShowAll(false)
                  }}
                  className={cn(toggleChip(tab === k), 'gap-1.5')}
                >
                  {t(`tx.center.tab_${k}`)}
                  <span className={chipCount(tab === k)}>{counts[k]}</span>
                </button>
              ))}
            </div>
          ) : (
            <span className={cn('text-[13px] font-medium', MUTED_TEXT)}>{t(`tx.center.tab_${tab}`)}</span>
          )
        }
      />

      <ul className={cn('-mt-1 divide-y', DIVIDE)}>
        {tab === 'submitted'
          ? tracked.slice(0, limit).map(({ tx, timeline }) => <RequestRow key={tx.id} tx={tx} timeline={timeline} />)
          : draftList.slice(0, limit).map(([flow, d]) => <DraftRow key={flow} flow={flow} draft={d} />)}
      </ul>

      {total > VISIBLE && (
        <button type="button" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} className={cn(TEXT_LINK, 'mt-2 text-[13px]')}>
          {showAll ? t('tx.center.view_less') : t('tx.center.view_all', { count: total })}
          <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform', showAll && 'rotate-180')} />
        </button>
      )}
    </CenterCard>
  )
}

function TypeIcon({ type, draft }: { type: TxFlowId; draft?: boolean }) {
  const Icon = TYPE_ICON[type]
  return (
    <span
      aria-hidden
      className={cn(
        'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
        draft
          ? 'border border-dashed border-slate-300 text-slate-500 dark:border-white/20 dark:text-slate-400'
          : 'bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20',
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
    </span>
  )
}

function RequestRow({ tx, timeline }: { tx: TrackedTransaction; timeline: Timeline }) {
  const { t } = useTranslation()
  const current = timeline.steps[timeline.currentIndex]
  const stage = timeline.complete ? t('tx.center.status_done') : t(`tracking.stage.${current.key}`)

  return (
    <li>
      <Link
        to={`/transactions/requests/${tx.id}`}
        className="group -mx-3 flex items-start gap-3.5 rounded-2xl px-3 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary dark:hover:bg-white/5"
      >
        <TypeIcon type={tx.type} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className={cn('text-[14px] font-bold', HEADING)}>{trackedLabel(t, tx)}</p>
              <p className={cn('mt-0.5 flex flex-wrap gap-x-2 text-[12px]', MUTED_TEXT)}>
                {tx.ref && <span className="font-mono">{tx.ref}</span>}
                <span>{t('tracking.submitted_on', { date: txDate(tx.submittedAt, false) })}</span>
              </p>
            </div>
            {tx.amount != null && <p className={cn('text-[15px] font-bold tabular-nums', HEADING)}>{usd(tx.amount)}</p>}
          </div>
          <p className={cn('mt-2 text-[13px]', BODY_TEXT)}>
            <span className={cn('font-semibold', timeline.complete ? 'text-emerald-700 dark:text-emerald-300' : HEADING)}>{stage}</span>
            {' · '}
            {timeline.complete ? t('tx.center.done_on', { date: txDate(timeline.expectedAt, false) }) : t('tx.center.expected_on', { date: txDate(timeline.expectedAt, false) })}
          </p>
        </div>
        <ChevronRight aria-hidden className="mt-3 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </Link>
    </li>
  )
}

function DraftRow({ flow, draft }: { flow: TxFlowId; draft: TxDraft }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const clear = useTxFlowStore((s) => s.clear)
  const [confirming, setConfirming] = useState(false)
  const amount = typeof draft.data.amount === 'number' && draft.data.amount > 0 ? usd(draft.data.amount) : null
  const stepText = t('tx.common.step_of', { current: draft.step, total: Math.max(draft.steps, 1) })

  return (
    <li className="flex items-start gap-3.5 py-4">
      <TypeIcon type={flow} draft />
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className={cn('text-[14px] font-bold', HEADING)}>{t(`tx.${flow}.title`)}</p>
            <p className={cn('mt-0.5 text-[13px]', BODY_TEXT)}>
              {[amount, stepText, t('tx.center.saved_on', { date: txDate(draft.updatedAt, false) })].filter(Boolean).join(' · ')}
            </p>
          </div>
          {!confirming && (
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setConfirming(true)} className={cn(TEXT_LINK, 'text-[13px] text-slate-600 dark:text-slate-300')}>
                {t('tx.center.discard')}
              </button>
              <button type="button" onClick={() => navigate(resumePath(flow, draft.step))} className={cn(PILL_SECONDARY, 'h-9 px-4 text-[13px]')}>
                {t('tx.center.resume')}
              </button>
            </div>
          )}
        </div>

        {confirming && (
          <ConfirmLine text={t('tx.center.discard_confirm')} keep={t('tx.center.cancel_keep')} yes={t('tx.center.discard')} onKeep={() => setConfirming(false)} onYes={() => clear(flow)} />
        )}
      </div>
    </li>
  )
}

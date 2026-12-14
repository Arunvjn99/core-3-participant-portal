import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronUp, History } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { GenerateStatementDialog } from '@/features/documents/GenerateStatementDialog'
import { BODY_TEXT, HEADING, MUTED_TEXT, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { txDate, usd } from '../txData'
import { toggleChip } from '../txStyles'
import { buildHistory, type HistoryGroup, type HistoryRow } from './centerData'
import { CenterCard, CenterCardHeader, StatusPill } from './centerParts'

const GROUPS: (HistoryGroup | 'all')[] = ['all', 'in', 'out', 'invest']
/** Shown at first; each View More adds MORE */
const FIRST = 4
const MORE = 10

/** The account's one history: money in, money out and investment changes, newest first */
export function TxHistory() {
  const { t } = useTranslation()
  const now = useNow()
  const deferral = useElectionsStore((s) => s.deferral)
  const frequency = useProfileStore((s) => s.employment.payrollFrequency)
  const salary = useEnrollmentDraftStore((s) => s.draftData.savings?.salary ?? s.draftData.personalization?.salary) ?? 85_000
  const tracked = useTransactionTracker((s) => s.items)
  const [group, setGroup] = useState<HistoryGroup | 'all'>('all')
  const [count, setCount] = useState(FIRST)
  const [statement, setStatement] = useState(false)

  const rows = useMemo(() => buildHistory({ t, deferral, salary, frequency, tracked, now }), [t, deferral, salary, frequency, tracked, now])
  const visible = rows.filter((r) => group === 'all' || r.group === group)
  const shown = visible.slice(0, count)
  const left = visible.length - shown.length
  const labelOf = (r: HistoryRow) => ('key' in r.label ? t(r.label.key) : r.label.text)
  const amountText = (r: HistoryRow) =>
    r.amount == null ? '' : r.group === 'invest' ? usd(r.amount, true) : `${r.amount > 0 ? '+' : '−'}${usd(Math.abs(r.amount), true)}`
  /** Money in (green, arrow in) or out (red, arrow out); investment changes move money inside the account, so neither */
  const directionOf = (r: HistoryRow) => (r.amount == null || r.group === 'invest' ? null : r.amount > 0 ? 'in' : 'out')
  const amountClass = (r: HistoryRow) => {
    const dir = directionOf(r)
    return cn(
      'whitespace-nowrap text-[14px] font-semibold tabular-nums',
      r.status === 'cancelled' ? cn(MUTED_TEXT, 'line-through') : dir === 'in' ? 'text-emerald-700 dark:text-emerald-300' : dir === 'out' ? 'text-red-700 dark:text-red-300' : HEADING,
    )
  }
  const amount = (r: HistoryRow) => {
    const dir = directionOf(r)
    const Arrow = dir === 'in' ? ArrowDownLeft : ArrowUpRight
    return (
      <span className={cn('inline-flex items-center justify-end gap-1', amountClass(r))}>
        {dir && <Arrow className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />}
        {amountText(r)}
      </span>
    )
  }
  const cancelled = <StatusPill tone="slate">{t('tx.center.status_cancelled')}</StatusPill>

  return (
    <CenterCard>
      <CenterCardHeader
        Icon={History}
        title={t('tx.center.history_title')}
        right={
          <button type="button" onClick={() => setStatement(true)} className={cn(PILL_SECONDARY, 'h-9 px-4 text-[13px]')}>
            {t('documents.generate.open')}
          </button>
        }
      />
      <div role="tablist" aria-label={t('tx.center.history_title')} className="mb-3 flex flex-wrap gap-1.5">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            role="tab"
            aria-selected={group === g}
            onClick={() => {
              setGroup(g)
              setCount(FIRST)
            }}
            className={toggleChip(group === g)}
          >
            {t(`tx.center.history_${g}`)}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={cn('py-6 text-center text-[14px]', BODY_TEXT)}>{t('tx.center.history_none')}</p>
      ) : (
        <>
        {/* Phones: one line per entry, amount on the right */}
        <ul className="divide-y divide-slate-200/80 sm:hidden dark:divide-white/10">
          {shown.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className={cn('text-[14px] font-medium', HEADING)}>{labelOf(r)}</p>
                <p className={cn('mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px]', MUTED_TEXT)}>
                  {txDate(r.at)}
                  {r.ref && <span className="font-mono">{r.ref}</span>}
                  {r.status === 'cancelled' && cancelled}
                </p>
              </div>
              <span className="shrink-0 text-right">{amount(r)}</span>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[32rem] text-left">
            <thead>
              <tr className={cn('border-b border-slate-200/80 text-[12px] dark:border-white/10', MUTED_TEXT)}>
                <th scope="col" className="py-2 pr-4 font-medium">
                  {t('tx.center.col_date')}
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  {t('tx.center.col_what')}
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  {t('tx.center.col_amount')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className={cn('whitespace-nowrap py-2.5 pr-4 text-[13px] tabular-nums', BODY_TEXT)}>{txDate(r.at)}</td>
                  <td className="py-2.5 pr-4">
                    <span className={cn('text-[14px] font-medium', HEADING)}>{labelOf(r)}</span>
                    {r.ref && <span className={cn('ml-2 font-mono text-[12px]', MUTED_TEXT)}>{r.ref}</span>}
                    {r.status === 'cancelled' && <span className="ml-2 align-middle">{cancelled}</span>}
                  </td>
                  <td className="py-2.5 text-right">{amount(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      {visible.length > FIRST && (
        <div className={cn('mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3', 'border-slate-200/80 dark:border-white/10')}>
          <p className={cn('text-[12px]', MUTED_TEXT)} aria-live="polite">
            {t('tx.center.showing', { shown: shown.length, total: visible.length })}
          </p>
          {left > 0 ? (
            <button type="button" onClick={() => setCount((c) => c + MORE)} className={cn(TEXT_LINK, 'text-[13px]')}>
              {t('tx.center.view_more', { count: Math.min(MORE, left) })}
              <ChevronDown aria-hidden className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={() => setCount(FIRST)} className={cn(TEXT_LINK, 'text-[13px]')}>
              {t('tx.center.view_less')}
              <ChevronUp aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      <GenerateStatementDialog open={statement} onClose={() => setStatement(false)} />
    </CenterCard>
  )
}

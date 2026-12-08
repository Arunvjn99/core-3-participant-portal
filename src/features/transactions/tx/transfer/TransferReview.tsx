import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil } from 'lucide-react'
import { cn } from '@/lib/cn'
import { HEADING, MUTED_TEXT, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { fundByTicker } from '@/features/plan/planFunds'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { nextMarketClose, trackingRef, txDate, usd } from '../txData'
import { AlertOptIn, NextSteps, Note, Panel, ReviewList, Rows, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useTransferDraft } from './transferDraft'
import { FromTo } from './transferParts'

/** Step 3: what moves and when, what happens next, alerts, then submit */
export default function TransferReview() {
  const { t } = useTranslation()
  const { finish, goTo } = useTxStep()
  const { d, set, investment, fromHolding, amount, currentMix, newMix, issue } = useTransferDraft()
  const track = useTransactionTracker((s) => s.track)
  const saveInvestment = useElectionsStore((s) => s.saveInvestment)
  const [busy, setBusy] = useState(false)
  const future = d.kind === 'future'
  const fromName = fromHolding?.fund.name ?? ''
  const toName = fundByTicker(d.to)?.name ?? ''

  const submit = () => {
    setBusy(true)
    if (future) {
      saveInvestment({
        ...investment,
        mode: 'own',
        riskStyle: undefined,
        allocations: { all: newMix, preTax: newMix, roth: newMix },
        applyAllSources: true,
      })
    }
    const id = future
      ? track({
          type: 'transfer',
          description: 'Future contribution change',
          labelKey: 'tx.center.label.transfer_future',
          ref: trackingRef('FE'),
          alerts: d.alerts,
        })
      : track({
          type: 'transfer',
          amount,
          description: `Transfer from ${fromName} to ${toName}`,
          labelKey: 'tx.center.label.transfer',
          ref: trackingRef('TR'),
          alerts: d.alerts,
        })
    finish(id)
  }

  // Every fund in the old or the new mix, with both shares
  const mixRows = [...new Set([...Object.keys(newMix), ...Object.keys(currentMix)])].map((tk) => ({
    name: fundByTicker(tk)?.name ?? tk,
    was: currentMix[tk] ?? 0,
    now: newMix[tk] ?? 0,
  }))

  return (
    <>
      <StepIntro title={future ? t('tx.transfer.review_future_title') : t('tx.transfer.review_title')} sub={t('tx.transfer.review_sub')} />

      <Panel>
        <ReviewList
          rows={
            future
              ? [
                  { label: t('tx.transfer.r_what'), value: t('tx.transfer.future'), edit: 'what' },
                  { label: t('tx.transfer.r_when'), value: t('tx.transfer.r_next_paycheck') },
                ]
              : [
                  { label: t('tx.transfer.r_what'), value: t('tx.transfer.existing'), edit: 'what' },
                  { label: t('tx.transfer.r_funds'), value: <FromTo from={fromName} to={toName} />, edit: 'move' },
                  {
                    label: t('tx.transfer.r_amount'),
                    value: usd(amount, true),
                    sub: d.mode === 'all' ? t('tx.transfer.r_amount_all') : d.mode === 'percent' ? t('tx.transfer.r_amount_pct', { pct: d.percent }) : undefined,
                    edit: 'move',
                    strong: true,
                  },
                  { label: t('tx.transfer.r_when'), value: txDate(nextMarketClose()), sub: t('tx.transfer.r_when_close') },
                ]
          }
        />
      </Panel>

      {future && (
        <Panel
          className="mt-4"
          title={t('tx.transfer.r_mix')}
          action={
            <button type="button" onClick={() => goTo('move')} aria-label={t('tx.common.edit_item', { item: t('tx.transfer.r_mix') })} className={cn(TEXT_LINK, 'text-[13px]')}>
              <Pencil className="h-3.5 w-3.5" aria-hidden />
              {t('tx.common.edit')}
            </button>
          }
        >
          <Rows
            rows={mixRows.map((r) => ({
              label: r.name,
              value:
                r.was === r.now ? (
                  <span className={cn('font-medium', MUTED_TEXT)}>{t('tx.transfer.pct', { pct: r.now })}</span>
                ) : (
                  <FromTo
                    from={<span className={cn('font-medium', MUTED_TEXT)}>{t('tx.transfer.pct', { pct: r.was })}</span>}
                    to={<span className={cn('font-bold', HEADING)}>{t('tx.transfer.pct', { pct: r.now })}</span>}
                  />
                ),
            }))}
          />
          {!investment.applyAllSources && <Note className="mt-4">{t('tx.transfer.one_mix')}</Note>}
        </Panel>
      )}

      <Panel className="mt-4" title={t('tx.common.what_next')}>
        <NextSteps type="transfer" />
      </Panel>

      <Panel className="mt-4">
        <AlertOptIn value={d.alerts} onChange={(alerts) => set({ alerts })} />
      </Panel>

      <StepActions nextLabel={t('tx.common.submit')} disabled={!!issue} hint={issue ? t(issue.key, issue.params) : null} busy={busy} onNext={submit} />
    </>
  )
}

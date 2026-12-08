import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { RULE } from '@/features/enrollment/enrollmentUi'
import { useElectionsStore } from '@/features/plan/electionsStore'
import type { Allocation, InvestmentElection } from '@/features/plan/electionsData'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { nextMarketClose, trackingRef, txDate, usd } from '../txData'
import { AlertOptIn, CheckRow, NextSteps, Panel, ReviewList, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useRebalanceDraft } from './rebalanceDraft'

/** Step 3: the trades in brief with Edit, whether future money follows the targets, what happens next and alerts */
export default function RebalanceReview() {
  const { t } = useTranslation()
  const { finish } = useTxStep()
  const { d, set, investment, plan, targetTotal, differs } = useRebalanceDraft()
  const track = useTransactionTracker((s) => s.track)
  const saveInvestment = useElectionsStore((s) => s.saveInvestment)
  const [busy, setBusy] = useState(false)

  // Nothing valid to submit: back to the first step
  if (targetTotal !== 100 || plan.moved === 0) return <Navigate to="/transactions/rebalance" replace />

  const autoChanged = d.autoRebalance !== investment.autoRebalance
  const saveMix = differs && d.applyFuture

  const submit = () => {
    setBusy(true)
    const id = track({
      type: 'rebalance',
      amount: plan.moved,
      description: 'Rebalance to target mix',
      labelKey: 'tx.center.label.rebalance',
      ref: trackingRef('RB'),
      alerts: d.alerts,
    })
    if (saveMix || autoChanged) {
      const targets: Allocation = Object.fromEntries(Object.entries(d.targets).filter(([, p]) => p > 0))
      const election: InvestmentElection = saveMix
        ? { ...investment, mode: 'own', riskStyle: undefined, applyAllSources: true, allocations: { all: targets, preTax: targets, roth: targets }, autoRebalance: d.autoRebalance }
        : { ...investment, autoRebalance: d.autoRebalance }
      saveInvestment(election, { rebalanceChanged: autoChanged })
    }
    finish(id)
  }

  return (
    <>
      <StepIntro title={t('tx.rebalance.review_title')} sub={t('tx.rebalance.review_sub')} />

      <Panel>
        <ReviewList
          rows={[
            {
              label: t('tx.rebalance.r_trades'),
              value: t('tx.rebalance.r_trades_value', { count: plan.sells.length + plan.buys.length }),
              sub: t('tx.rebalance.r_trades_sub', { sells: plan.sells.length, buys: plan.buys.length }),
              edit: 'trades',
            },
            { label: t('tx.rebalance.r_moved'), value: usd(plan.moved), sub: t('tx.rebalance.r_moved_sub'), edit: 'target', strong: true },
            { label: t('tx.rebalance.r_date'), value: txDate(nextMarketClose()), sub: t('tx.rebalance.r_date_sub') },
            {
              label: t('tx.rebalance.r_auto'),
              value: d.autoRebalance ? t('tx.rebalance.r_auto_on') : t('tx.rebalance.r_auto_off'),
              sub: d.autoRebalance ? t('tx.rebalance.r_auto_sub') : undefined,
              edit: 'target',
            },
          ]}
        />
        {differs && (
          <div className={cn('mt-4 border-t pt-4', RULE)}>
            <CheckRow checked={d.applyFuture} onChange={(applyFuture) => set({ applyFuture })}>
              {t('tx.rebalance.future')}
            </CheckRow>
          </div>
        )}
      </Panel>

      <Panel className="mt-4" title={t('tx.common.what_next')}>
        <NextSteps type="rebalance" />
      </Panel>

      <Panel className="mt-4">
        <AlertOptIn value={d.alerts} onChange={(alerts) => set({ alerts })} />
      </Panel>

      <StepActions nextLabel={t('tx.common.submit')} busy={busy} onNext={submit} />
    </>
  )
}

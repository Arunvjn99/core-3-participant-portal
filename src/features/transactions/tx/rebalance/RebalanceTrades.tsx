import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, RULE } from '@/features/enrollment/enrollmentUi'
import { nextMarketClose, txDate, usd } from '../txData'
import { FieldLabel, Note, Panel, Rows, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useRebalanceDraft } from './rebalanceDraft'
import type { Trade } from './rebalanceData'

/** Step 2: the sells and buys that bring the mix to the targets, which net to zero */
export default function RebalanceTrades() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { plan, targetTotal } = useRebalanceDraft()

  // Targets that don't add up to 100 can't be traded: back to the first step
  if (targetTotal !== 100) return <Navigate to="/transactions/rebalance" replace />

  const none = plan.moved === 0
  const tradeRows = (trades: Trade[]) =>
    trades.map((x) => ({
      label: (
        <>
          <span className={cn('block font-semibold', HEADING)}>{x.fund.name}</span>
          <span className={cn('block text-[12px]', MUTED_TEXT)}>{t('tx.rebalance.trade_move', { from: x.fromPct.toFixed(1), to: x.toPct })}</span>
        </>
      ),
      value: usd(x.amount),
    }))

  return (
    <>
      <StepIntro title={t('tx.rebalance.trades_title')} sub={t('tx.rebalance.trades_sub')} />

      {none ? (
        <Panel title={t('tx.rebalance.none_title')}>
          <p className={cn('text-[14px]', BODY_TEXT)}>{t('tx.rebalance.none_desc')}</p>
        </Panel>
      ) : (
        <Panel title={t('tx.rebalance.trades_panel')}>
          <FieldLabel>{t('tx.rebalance.sell')}</FieldLabel>
          <Rows rows={[...tradeRows(plan.sells), { label: t('tx.rebalance.total_sold'), value: usd(plan.moved), strong: true }]} />

          <div className={cn('mt-5 border-t pt-5', RULE)}>
            <FieldLabel>{t('tx.rebalance.buy')}</FieldLabel>
            <Rows rows={[...tradeRows(plan.buys), { label: t('tx.rebalance.total_bought'), value: usd(plan.moved), strong: true }]} />
          </div>

          <div className={cn('mt-5 border-t pt-5', RULE)}>
            <Rows rows={[{ label: t('tx.rebalance.net'), value: usd(0) }]} />
            <Note className="mt-4">{t('tx.rebalance.trades_note', { date: txDate(nextMarketClose()) })}</Note>
          </div>
        </Panel>
      )}

      <StepActions disabled={none} hint={none ? t('tx.rebalance.none_hint') : null} onNext={next} />
    </>
  )
}

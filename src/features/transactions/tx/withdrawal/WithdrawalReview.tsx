import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { ON_FILE, WITHDRAWAL_RULES, trackingRef, usd } from '../txData'
import { AlertOptIn, CheckRow, NextSteps, Panel, ReviewList, StepActions, StepColumns, StepIntro, type ReviewRow } from '../ui'
import { useTxStep } from '../txStep'
import { WITHDRAWAL_DESCRIPTION, useWithdrawalDraft } from './withdrawalDraft'

/** Step 4: every answer with Edit, what happens next, alerts, and the confirmation to submit */
export default function WithdrawalReview() {
  const { t } = useTranslation()
  const { finish } = useTxStep()
  const { d, set, option, gross, taxes } = useWithdrawalDraft()
  const track = useTransactionTracker((s) => s.track)
  const [busy, setBusy] = useState(false)

  if (!option) return <Navigate to="/transactions/withdrawal" replace />

  const kind = option.kind
  const hardship = kind === 'hardship'

  const submit = () => {
    setBusy(true)
    const id = track({
      type: 'withdrawal',
      amount: gross,
      description: WITHDRAWAL_DESCRIPTION[kind],
      labelKey: `tx.center.label.withdrawal_${kind}`,
      method: d.method,
      ref: trackingRef('WD'),
      alerts: d.alerts,
    })
    finish(id)
  }

  const rows: ReviewRow[] = [
    { label: t('tx.withdrawal.r_kind'), value: t(`tx.withdrawal.kind_${kind}`), edit: 'type' },
    ...(hardship && d.reason ? [{ label: t('tx.withdrawal.r_reason'), value: t(`tx.withdrawal.reason_${d.reason}`), edit: 'certify' }] : []),
    { label: t('tx.withdrawal.r_amount'), value: usd(gross, true), edit: 'amount', strong: true },
    {
      label: t('tx.withdrawal.r_taxes'),
      value: `−${usd(taxes.federal + taxes.state, true)}`,
      sub: t('tx.withdrawal.r_taxes_sub', { federal: WITHDRAWAL_RULES.federalPct[kind], state: WITHDRAWAL_RULES.statePct }),
      edit: 'amount',
    },
    {
      label: t('tx.withdrawal.r_receive'),
      value: usd(taxes.net, true),
      sub: taxes.penalty > 0 ? t('tx.withdrawal.r_penalty_sub', { penalty: usd(taxes.penalty, true) }) : undefined,
      edit: 'amount',
      strong: true,
    },
    {
      label: t('tx.withdrawal.r_paid_to'),
      value: d.method === 'eft' ? t('tx.common.eft') : t('tx.common.check'),
      sub: d.method === 'eft' ? `${ON_FILE.bank.name} ••${ON_FILE.bank.last4}` : ON_FILE.address.line1,
      edit: 'amount',
    },
    hardship
      ? { label: t('tx.withdrawal.r_certified'), value: t('tx.withdrawal.r_certified_value'), sub: d.proofFile ?? t('tx.withdrawal.r_no_docs'), edit: 'certify' }
      : { label: t('tx.withdrawal.r_notice'), value: t('tx.withdrawal.r_notice_value'), edit: 'certify' },
  ]

  return (
    <>
      <StepIntro title={t('tx.withdrawal.review_title')} sub={t('tx.withdrawal.review_sub')} />

      <StepColumns
        aside={
          <Panel title={t('tx.common.what_next')}>
            <NextSteps type="withdrawal" method={d.method} />
          </Panel>
        }
        actions={
          // The confirmation stays right above Submit at every width
          <div className="lg:mt-4">
            <CheckRow checked={d.agreed} onChange={(agreed) => set({ agreed })}>
              {t('tx.withdrawal.agree')}
            </CheckRow>
            <StepActions nextLabel={t('tx.common.submit')} disabled={!d.agreed} hint={t('tx.withdrawal.agree_hint')} busy={busy} onNext={submit} />
          </div>
        }
      >
        <Panel>
          <ReviewList rows={rows} />
        </Panel>

        <Panel>
          <AlertOptIn value={d.alerts} onChange={(alerts) => set({ alerts })} />
        </Panel>
      </StepColumns>
    </>
  )
}

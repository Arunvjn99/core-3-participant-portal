import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { LOAN_RULES, ON_FILE, firstLoanPaymentDate, loanPayment, trackingRef, txDate, usd } from '../txData'
import { AlertOptIn, CheckRow, NextSteps, Panel, ReviewList, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useLoanDraft } from './loanDraft'

/** Step 4: every answer with Edit, what happens next, alerts, and the agreement to submit */
export default function LoanReview() {
  const { t } = useTranslation()
  const { finish } = useTxStep()
  const { d, set } = useLoanDraft()
  const track = useTransactionTracker((s) => s.track)
  const [busy, setBusy] = useState(false)
  const pay = loanPayment(d.amount, d.months)

  const submit = () => {
    setBusy(true)
    const id = track({
      type: 'loan',
      amount: d.amount,
      description: d.kind === 'general' ? 'General purpose loan' : 'Home purchase loan',
      labelKey: `tx.center.label.loan_${d.kind}`,
      method: d.method,
      ref: trackingRef('LN'),
      alerts: d.alerts,
    })
    finish(id)
  }

  return (
    <>
      <StepIntro title={t('tx.loan.review_title')} sub={t('tx.loan.review_sub')} />

      <StepColumns
        aside={
          <Panel title={t('tx.common.what_next')}>
            <NextSteps type="loan" method={d.method} />
          </Panel>
        }
      >
        <Panel>
          <ReviewList
            rows={[
              { label: t('tx.loan.r_kind'), value: t(`tx.loan.kind_${d.kind}`), edit: 'amount' },
              { label: t('tx.loan.r_amount'), value: usd(d.amount), edit: 'amount', strong: true },
              {
                label: t('tx.loan.r_term'),
                value: t('tx.common.years', { count: d.months / 12 }),
                sub: t('tx.loan.r_term_sub', { payment: usd(pay.payment, true), rate: LOAN_RULES.ratePct }),
                edit: 'amount',
              },
              { label: t('tx.loan.r_first'), value: txDate(firstLoanPaymentDate()) },
              {
                label: t('tx.loan.r_paid_to'),
                value: d.method === 'eft' ? t('tx.common.eft') : t('tx.common.check'),
                sub: d.method === 'eft' ? `${ON_FILE.bank.name} ••${ON_FILE.bank.last4}` : ON_FILE.address.line1,
                edit: 'payment',
              },
              {
                label: t('tx.loan.r_receive'),
                value: usd(d.amount - LOAN_RULES.originationFee, true),
                sub: t('tx.loan.r_receive_sub', { fee: usd(LOAN_RULES.originationFee) }),
                edit: 'payment',
              },
              {
                label: t('tx.loan.r_agreement'),
                value: d.signMode === 'esign' ? t('tx.loan.r_signed_as', { name: d.signedName.trim() }) : d.agreementFile,
                edit: 'documents',
              },
              ...(d.kind === 'residential' ? [{ label: t('tx.loan.r_purchase'), value: d.purchaseFile, edit: 'documents' }] : []),
            ]}
          />
        </Panel>

        <Panel>
          <AlertOptIn value={d.alerts} onChange={(alerts) => set({ alerts })} />
        </Panel>

        <div>
          <CheckRow checked={d.agreed} onChange={(agreed) => set({ agreed })}>
            {t('tx.loan.agree')}
          </CheckRow>
        </div>

        <StepActions nextLabel={t('tx.common.submit')} disabled={!d.agreed} hint={t('tx.loan.agree_hint')} busy={busy} onNext={submit} />
      </StepColumns>
    </>
  )
}

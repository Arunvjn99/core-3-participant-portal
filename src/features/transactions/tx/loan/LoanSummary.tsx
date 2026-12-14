import { useTranslation } from 'react-i18next'
import { LOAN_RULES, loanPayment, usd } from '../txData'
import { Panel, Rows } from '../ui'
import { useLoanDraft } from './loanDraft'

/** What has been chosen so far, beside a step that has no figures of its own */
export function LoanSummary() {
  const { t } = useTranslation()
  const { d } = useLoanDraft()
  const pay = loanPayment(d.amount || 0, d.months)
  return (
    <Panel title={t('tx.loan.summary_title')}>
      <Rows
        rows={[
          { label: t('tx.loan.r_kind'), value: t(`tx.loan.kind_${d.kind}`) },
          { label: t('tx.loan.r_amount'), value: usd(d.amount) },
          { label: t('tx.loan.r_term'), value: t('tx.common.years', { count: d.months / 12 }) },
          { label: t('tx.loan.monthly_payment'), value: usd(pay.payment, true) },
          { label: t('tx.loan.r_receive'), value: usd(d.amount - LOAN_RULES.originationFee, true), strong: true },
        ]}
      />
    </Panel>
  )
}

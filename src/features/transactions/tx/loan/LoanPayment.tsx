import { useTranslation } from 'react-i18next'
import { LOAN_RULES, ON_FILE, PAYOUT_DAYS, firstLoanPaymentDate, lastLoanPaymentDate, loanPayment, txDate, usd } from '../txData'
import { ChoiceCard, ChoiceGroup, Note, Panel, Rows, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useLoanDraft } from './loanDraft'

/** Step 2: how the money is paid out, how it is paid back, and every fee */
export default function LoanPayment() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useLoanDraft()
  const pay = loanPayment(d.amount, d.months)
  const address = `${ON_FILE.address.line1}, ${ON_FILE.address.city}, ${ON_FILE.address.state} ${ON_FILE.address.zip}`

  return (
    <>
      <StepIntro title={t('tx.loan.payment_title')} sub={t('tx.loan.payment_sub')} />

      <StepColumns
        aside={
          <>
            <Panel title={t('tx.loan.repay_title')}>
              <Rows
                rows={[
                  { label: t('tx.loan.repay_how'), value: t('tx.loan.repay_payroll') },
                  { label: t('tx.loan.monthly_payment'), value: usd(pay.payment, true) },
                  { label: t('tx.loan.first_payment'), value: txDate(firstLoanPaymentDate()) },
                  { label: t('tx.loan.last_payment'), value: txDate(lastLoanPaymentDate(d.months)) },
                ]}
              />
              <Note className="mt-4">{t('tx.loan.prepay_note')}</Note>
            </Panel>

            <Panel title={t('tx.loan.fees_title')}>
              <Rows
                rows={[
                  { label: t('tx.loan.fee_amount'), value: usd(d.amount, true) },
                  { label: t('tx.loan.fee_origination'), value: `−${usd(LOAN_RULES.originationFee, true)}` },
                  { label: t('tx.loan.fee_receive'), value: usd(d.amount - LOAN_RULES.originationFee, true), strong: true },
                ]}
              />
              <Note className="mt-4">{t('tx.loan.fees_note', { interest: usd(pay.totalInterest, true) })}</Note>
            </Panel>
          </>
        }
      >
        <Panel>
          <ChoiceGroup label={t('tx.loan.get_money')} value={d.method} onValueChange={(method) => set({ method })}>
            <ChoiceCard
              value="eft"
              title={t('tx.common.eft')}
              desc={t('tx.common.eft_desc', { bank: ON_FILE.bank.name, last4: ON_FILE.bank.last4 })}
              aside={t('tx.common.business_days', { days: PAYOUT_DAYS.eft })}
            />
            <ChoiceCard
              value="check"
              title={t('tx.common.check')}
              desc={t('tx.common.check_desc', { address })}
              aside={t('tx.common.business_days', { days: PAYOUT_DAYS.check })}
            />
          </ChoiceGroup>
        </Panel>

        <StepActions
          onNext={() => {
            set({ method: d.method })
            next()
          }}
        />
      </StepColumns>
    </>
  )
}

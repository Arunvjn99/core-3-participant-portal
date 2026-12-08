import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Download } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, RULE, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { LOAN_RULES, loanPayment, usd } from '../txData'
import { FileDrop, Panel, Segmented, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useLoanDraft, type LoanDraft } from './loanDraft'

/** Step 3: sign the loan agreement online or upload a signed copy; home loans also need the purchase agreement */
export default function LoanDocuments() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useLoanDraft()
  const nameId = useId()
  const pay = loanPayment(d.amount, d.months)
  const terms = t('tx.loan.terms_line', {
    amount: usd(d.amount),
    rate: LOAN_RULES.ratePct,
    term: t('tx.common.years', { count: d.months / 12 }),
    payment: usd(pay.payment, true),
  })

  const signed = d.signMode === 'esign' ? d.signedName.trim().length >= 3 : !!d.agreementFile
  const needsPurchase = d.kind === 'residential'
  const hint = !signed ? (d.signMode === 'esign' ? t('tx.loan.docs_hint_name') : t('tx.loan.docs_hint_file')) : needsPurchase && !d.purchaseFile ? t('tx.loan.docs_hint_purchase') : null

  const download = () => {
    const text = [t('tx.loan.agreement_title'), '', terms, '', t('tx.loan.agreement_file_body')].join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${t('tx.loan.agreement_title')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <StepIntro title={t('tx.loan.docs_title')} sub={t('tx.loan.docs_sub')} />

      <Panel title={t('tx.loan.agreement_title')}>
        <p className={cn('text-[14px] font-semibold', HEADING)}>{terms}</p>
        <div className="mt-4">
          <Segmented<LoanDraft['signMode']>
            label={t('tx.loan.sign_mode')}
            value={d.signMode}
            onChange={(signMode) => set({ signMode })}
            options={[
              { value: 'esign', label: t('tx.loan.sign_esign') },
              { value: 'upload', label: t('tx.loan.sign_upload') },
            ]}
          />
        </div>

        <div className={cn('mt-5 border-t pt-5', RULE)}>
          {d.signMode === 'esign' ? (
            <>
              <label htmlFor={nameId} className={cn('mb-2 block text-[13px] font-semibold', HEADING)}>
                {t('tx.loan.sign_name')}
              </label>
              <input
                id={nameId}
                value={d.signedName}
                onChange={(e) => set({ signedName: e.target.value })}
                autoComplete="name"
                className={cn(
                  'h-12 w-full rounded-2xl bg-white px-4 font-serif text-[18px] italic outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-primary dark:bg-white/5 dark:ring-white/15',
                  HEADING,
                )}
              />
              <p className={cn('mt-1.5 text-[12px]', MUTED_TEXT)}>{t('tx.loan.sign_legal')}</p>
            </>
          ) : (
            <>
              <button type="button" onClick={download} className={cn(TEXT_LINK, 'mb-3 text-[14px]')}>
                <Download className="h-4 w-4" aria-hidden />
                {t('tx.loan.download')}
              </button>
              <FileDrop label={t('tx.loan.upload_agreement')} fileName={d.agreementFile} onFile={(agreementFile) => set({ agreementFile })} />
            </>
          )}
        </div>
      </Panel>

      {needsPurchase && (
        <Panel className="mt-4" title={t('tx.loan.purchase_title')}>
          <p className={cn('mb-4 text-[14px]', BODY_TEXT)}>{t('tx.loan.purchase_desc')}</p>
          <FileDrop label={t('tx.loan.upload_purchase')} fileName={d.purchaseFile} onFile={(purchaseFile) => set({ purchaseFile })} />
        </Panel>
      )}

      <StepActions disabled={!!hint} hint={hint} onNext={next} />
    </>
  )
}

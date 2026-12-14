import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { LOAN_RULES, loanPayment, usd } from '../txData'
import { FileDrop, Panel, Segmented, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { LoanSummary } from './LoanSummary'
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

      <StepColumns aside={<LoanSummary />}>
        <Panel title={t('tx.loan.agreement_title')}>
          <p className="text-[14px] font-semibold text-foreground">{terms}</p>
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

          <Separator className="my-5" />

          <div>
            {d.signMode === 'esign' ? (
              <>
                <Label htmlFor={nameId} className="mb-2 block text-[13px] font-semibold leading-snug text-foreground">
                  {t('tx.loan.sign_name')}
                </Label>
                <Input
                  id={nameId}
                  value={d.signedName}
                  onChange={(e) => set({ signedName: e.target.value })}
                  autoComplete="name"
                  aria-describedby={`${nameId}-legal`}
                  className="h-12 rounded-xl px-4 font-serif text-[18px] italic text-foreground md:text-[18px]"
                />
                <p id={`${nameId}-legal`} className="mt-1.5 text-[12px] text-muted-foreground">
                  {t('tx.loan.sign_legal')}
                </p>
              </>
            ) : (
              <>
                <Button type="button" variant="link" onClick={download} className="mb-3 h-auto gap-1.5 p-0 text-[14px] font-semibold dark:text-blue-300">
                  <Download aria-hidden />
                  {t('tx.loan.download')}
                </Button>
                <FileDrop label={t('tx.loan.upload_agreement')} fileName={d.agreementFile} onFile={(agreementFile) => set({ agreementFile })} />
              </>
            )}
          </div>
        </Panel>

        {needsPurchase && (
          <Panel title={t('tx.loan.purchase_title')}>
            <p className="mb-4 text-[14px] text-muted-foreground">{t('tx.loan.purchase_desc')}</p>
            <FileDrop label={t('tx.loan.upload_purchase')} fileName={d.purchaseFile} onFile={(purchaseFile) => set({ purchaseFile })} />
          </Panel>
        )}

        <StepActions disabled={!!hint} hint={hint} onNext={next} />
      </StepColumns>
    </>
  )
}

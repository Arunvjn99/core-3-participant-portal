import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Separator } from '@/components/ui/separator'
import { HARDSHIP_REASONS, WITHDRAWAL_RULES, type HardshipReason } from '../txData'
import { CheckRow, FieldLabel, FileDrop, Note, Panel, Segmented, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { ageText, useWithdrawalDraft } from './withdrawalDraft'
import { WithdrawalSummary } from './WithdrawalSummary'

/** Step 3: a hardship's reason and the participant's certification; other kinds acknowledge the Special Tax Notice */
export default function WithdrawalCertify() {
  const { option } = useWithdrawalDraft()
  if (!option) return <Navigate to="/transactions/withdrawal" replace />
  return option.kind === 'hardship' ? <HardshipCertify /> : <TaxNotice />
}

function HardshipCertify() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useWithdrawalDraft()
  const done = !!d.reason && d.attestNeed && d.attestAmount && d.attestOther

  return (
    <>
      <StepIntro title={t('tx.withdrawal.certify_title')} sub={t('tx.withdrawal.certify_sub')} />

      <StepColumns
        aside={<WithdrawalSummary />}
        actions={
          <StepActions disabled={!done} hint={t('tx.withdrawal.hardship_hint')} onNext={next} />
        }
      >
        <Panel>
          <Segmented<HardshipReason | ''>
            label={t('tx.withdrawal.reason')}
            value={d.reason ?? ''}
            onChange={(reason) => set({ reason: reason || undefined })}
            options={HARDSHIP_REASONS.map((r) => ({ value: r, label: t(`tx.withdrawal.reason_${r}`) }))}
          />

          <Separator className="my-6" />

          <div>
            <FieldLabel>{t('tx.withdrawal.attest_label')}</FieldLabel>
            <CheckRow checked={d.attestNeed} onChange={(attestNeed) => set({ attestNeed })}>
              {t('tx.withdrawal.attest_need')}
            </CheckRow>
            <CheckRow checked={d.attestAmount} onChange={(attestAmount) => set({ attestAmount })}>
              {t('tx.withdrawal.attest_amount')}
            </CheckRow>
            <CheckRow checked={d.attestOther} onChange={(attestOther) => set({ attestOther })}>
              {t('tx.withdrawal.attest_other')}
            </CheckRow>
          </div>

          <Separator className="my-5" />

          <div>
            <FieldLabel>{t('tx.withdrawal.proof')}</FieldLabel>
            <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">{t('tx.withdrawal.proof_desc')}</p>
            <FileDrop label={t('tx.withdrawal.proof_upload')} fileName={d.proofFile} onFile={(proofFile) => set({ proofFile })} />
          </div>
        </Panel>
      </StepColumns>
    </>
  )
}

function TaxNotice() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, age } = useWithdrawalDraft()
  const early = age < WITHDRAWAL_RULES.earlyPenaltyAge

  return (
    <>
      <StepIntro title={t('tx.withdrawal.notice_title')} sub={t('tx.withdrawal.notice_sub')} />

      <StepColumns
        aside={<WithdrawalSummary />}
        actions={
          <StepActions disabled={!d.noticeAck} hint={t('tx.withdrawal.notice_hint')} onNext={next} />
        }
      >
        <Panel title={t('tx.withdrawal.notice_panel')}>
          <div className="space-y-2">
            <Note>{t('tx.withdrawal.notice_income')}</Note>
            <Note>{t('tx.withdrawal.notice_rollover')}</Note>
            {early && (
              <Note tone="warn">
                {t('tx.withdrawal.notice_penalty', { age: ageText(WITHDRAWAL_RULES.earlyPenaltyAge), pct: WITHDRAWAL_RULES.earlyPenaltyPct })}
              </Note>
            )}
          </div>
          <Separator className="my-5" />
          <div>
            <CheckRow checked={d.noticeAck} onChange={(noticeAck) => set({ noticeAck })}>
              {t('tx.withdrawal.notice_ack')}
            </CheckRow>
          </div>
        </Panel>
      </StepColumns>
    </>
  )
}

import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { WITHDRAWAL_RULES, usd, type WithdrawalKind } from '../txData'
import { ChoiceCard, ChoiceGroup, Note, Panel, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { ageText, isOpen, useWithdrawalDraft } from './withdrawalDraft'

/** Step 1: which kind of withdrawal, with the most each one allows; `?kind=` preselects one */
export default function WithdrawalType() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, options, age } = useWithdrawalDraft()
  const [params, setParams] = useSearchParams()

  const open = options.filter(isOpen).map((o) => o.kind)
  const asked = params.get('kind') as WithdrawalKind | null
  // A link that asks for a kind wins until the participant picks one here
  const selected = asked && open.includes(asked) ? asked : d.kind && open.includes(d.kind) ? d.kind : undefined

  const pick = (kind: WithdrawalKind) => {
    set({ kind })
    if (asked) setParams({}, { replace: true })
  }

  return (
    <>
      <StepIntro title={t('tx.withdrawal.type_title')} sub={t('tx.withdrawal.type_sub')} />

      <StepColumns
        aside={
          <Panel title={t('tx.withdrawal.before_title')}>
            <div className="space-y-3">
              <Note>{t('tx.withdrawal.notice_income')}</Note>
              {age < WITHDRAWAL_RULES.earlyPenaltyAge && (
                <Note tone="warn">
                  {t('tx.withdrawal.notice_penalty', { age: ageText(WITHDRAWAL_RULES.earlyPenaltyAge), pct: WITHDRAWAL_RULES.earlyPenaltyPct })}
                </Note>
              )}
              <Note>
                {t('tx.withdrawal.loan_note')}{' '}
                <Button asChild variant="link" className="h-auto p-0 text-[13px] font-semibold dark:text-blue-300">
                  <Link to="/transactions/loan">{t('tx.withdrawal.loan_link')}</Link>
                </Button>
              </Note>
            </div>
          </Panel>
        }
        actions={
          <StepActions
            disabled={!selected}
            hint={t('tx.withdrawal.type_hint')}
            onNext={() => {
              set({ kind: selected })
              next()
            }}
          />
        }
      >
        <Panel>
          <ChoiceGroup label={t('tx.withdrawal.type_label')} value={selected} onValueChange={pick}>
            {options.map((o) => {
              const can = isOpen(o)
              return (
                <ChoiceCard
                  key={o.kind}
                  value={o.kind}
                  disabled={!can}
                  title={t(`tx.withdrawal.kind_${o.kind}`)}
                  desc={t(`tx.withdrawal.kind_${o.kind}_desc`)}
                  aside={can ? usd(o.max) : undefined}
                  asideSub={
                    can
                      ? t('tx.withdrawal.available')
                      : !o.eligible && o.opensAtAge != null
                        ? t('tx.withdrawal.opens_at', { age: ageText(o.opensAtAge) })
                        : t('tx.withdrawal.none_available')
                  }
                />
              )
            })}
          </ChoiceGroup>
        </Panel>
      </StepColumns>
    </>
  )
}

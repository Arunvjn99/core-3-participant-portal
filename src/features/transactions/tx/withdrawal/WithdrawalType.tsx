import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { RULE, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { usd, type WithdrawalKind } from '../txData'
import { ChoiceCard, ChoiceGroup, Note, Panel, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { ageText, isOpen, useWithdrawalDraft } from './withdrawalDraft'

/** Step 1: which kind of withdrawal, with the most each one allows; `?kind=` preselects one */
export default function WithdrawalType() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, options } = useWithdrawalDraft()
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

      <Panel>
        <ChoiceGroup label={t('tx.withdrawal.type_label')}>
          {options.map((o) => {
            const can = isOpen(o)
            return (
              <ChoiceCard
                key={o.kind}
                selected={selected === o.kind}
                onSelect={() => pick(o.kind)}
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

        <div className={cn('mt-6 border-t pt-5', RULE)}>
          <Note>
            {t('tx.withdrawal.loan_note')}{' '}
            <Link to="/transactions/loan" className={TEXT_LINK}>
              {t('tx.withdrawal.loan_link')}
            </Link>
          </Note>
        </div>
      </Panel>

      <StepActions
        disabled={!selected}
        hint={t('tx.withdrawal.type_hint')}
        onNext={() => {
          set({ kind: selected })
          next()
        }}
      />
    </>
  )
}

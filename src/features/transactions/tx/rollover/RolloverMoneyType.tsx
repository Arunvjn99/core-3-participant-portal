import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, RULE } from '@/features/enrollment/enrollmentUi'
import { ROLLOVER_MONEY } from '../txData'
import { ChoiceCard, ChoiceGroup, Note, Panel, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { moneyAllowed, useRolloverDraft } from './rolloverDraft'

/** Step 2: pre-tax, Roth, after-tax or not sure, and how the money is invested once it lands */
export default function RolloverMoneyType() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useRolloverDraft()
  const notes = [
    d.from === 'trad_ira' && t('tx.rollover.ira_note'),
    d.money === 'unsure' && t('tx.rollover.unsure_note'),
    d.money === 'roth' && t('tx.rollover.roth_note'),
  ].filter((n): n is string => !!n)

  return (
    <>
      <StepIntro title={t('tx.rollover.money_title')} sub={t('tx.rollover.money_sub')} />

      <Panel>
        <ChoiceGroup label={t('tx.rollover.money_label')} className="sm:grid-cols-2">
          {ROLLOVER_MONEY.map((money) => (
            <ChoiceCard
              key={money}
              selected={d.money === money}
              onSelect={() => set({ money })}
              disabled={!moneyAllowed(d.from, money)}
              title={t(`tx.rollover.money.${money}`)}
              desc={t(`tx.rollover.money_desc.${money}`)}
            />
          ))}
        </ChoiceGroup>
        {notes.length > 0 && (
          <div className="mt-4 space-y-2">
            {notes.map((n) => (
              <Note key={n}>{n}</Note>
            ))}
          </div>
        )}

        <p className={cn('mt-5 border-t pt-5 text-[13px] leading-relaxed', RULE, BODY_TEXT)}>{t('tx.rollover.invest_line')}</p>
      </Panel>

      <StepActions
        onNext={() => {
          set({ money: d.money })
          next()
        }}
      />
    </>
  )
}

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, RULE } from '@/features/enrollment/enrollmentUi'
import { ROLLOVER_FROM } from '../txData'
import { ChoiceCard, ChoiceGroup, FieldLabel, MoneyField, Panel, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { ROLLOVER_STEPS, moneyAllowed, useRolloverDraft } from './rolloverDraft'

/** Step 1: the whole journey at a glance, then where the money is coming from, who holds it and about how much */
export default function RolloverStart() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useRolloverDraft()
  const providerId = useId()
  const provider = d.provider.trim()
  const hint = provider.length < 2 ? t('tx.rollover.provider_missing') : null

  return (
    <>
      <StepIntro title={t('tx.rollover.start_title')} sub={t('tx.rollover.start_sub')} />

      <Panel title={t('tx.rollover.journey_title')}>
        <ol className="space-y-2.5">
          {ROLLOVER_STEPS.map((s, i) => (
            <li key={s.key} className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[12px] font-bold text-primary ring-1 ring-blue-100 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/20"
              >
                {i + 1}
              </span>
              <span className={cn('text-[14px]', BODY_TEXT)}>{t(`tx.rollover.journey.${s.key}`)}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel className="mt-4">
        <ChoiceGroup
          label={t('tx.rollover.from_label')}
          value={d.from}
          onValueChange={(from) => set({ from, ...(moneyAllowed(from, d.money) ? {} : { money: 'pre_tax' as const }) })}
          className="sm:grid-cols-2"
        >
          {ROLLOVER_FROM.map((from) => (
            <ChoiceCard
              key={from}
              value={from}
              title={t(`tx.rollover.from.${from}`)}
              desc={t(`tx.rollover.from_desc.${from}`)}
            />
          ))}
        </ChoiceGroup>

        <div className={cn('mt-6 grid gap-5 border-t pt-6 sm:grid-cols-2', RULE)}>
          <div>
            <FieldLabel htmlFor={providerId}>{t('tx.rollover.provider')}</FieldLabel>
            <div className="flex h-12 items-center rounded-2xl bg-white px-4 ring-1 ring-slate-200 transition-shadow focus-within:ring-2 focus-within:ring-primary dark:bg-white/5 dark:ring-white/15">
              <input
                id={providerId}
                value={d.provider}
                onChange={(e) => set({ provider: e.target.value })}
                placeholder={t('tx.rollover.provider_placeholder')}
                autoComplete="organization"
                aria-describedby={`${providerId}-hint`}
                className={cn('w-full min-w-0 !bg-transparent [html[data-theme=dark]_&]:!bg-transparent text-[16px] font-semibold outline-none placeholder:font-normal placeholder:text-slate-400', HEADING)}
              />
            </div>
            <p id={`${providerId}-hint`} className={cn('mt-1.5 text-[12px]', MUTED_TEXT)}>
              {t('tx.rollover.provider_hint')}
            </p>
          </div>
          <MoneyField label={t('tx.rollover.estimate')} value={d.estimate} onChange={(estimate) => set({ estimate })} hint={t('tx.rollover.estimate_hint')} />
        </div>
      </Panel>

      <StepActions
        disabled={!!hint}
        hint={hint}
        onNext={() => {
          set({ from: d.from, provider, estimate: d.estimate })
          next()
        }}
      />
    </>
  )
}

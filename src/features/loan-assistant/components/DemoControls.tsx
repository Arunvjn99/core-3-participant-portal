import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Timer } from 'lucide-react'
import { secondsToReview, useAssistant } from '../assistantStore'
import { SCENARIOS, type ScenarioId } from '../scenarios'

/**
 * For whoever runs the demo, not the participant: the scenario the fictional services play out, and the time from
 * the question to a complete review and to a submitted request. Shown in the Prototype Demo menu, outside the chat.
 */
export function LoanAssistantDemoControls() {
  const { t } = useTranslation()
  const scenarioId = useAssistant((x) => x.scenarioId)
  const setScenario = useAssistant((x) => x.setScenario)
  const loan = useAssistant((x) => x.loan)
  const id = useId()
  const toReview = secondsToReview(loan)
  const toSubmit = loan.metrics.startedAt !== undefined && loan.metrics.submittedAt !== undefined ? (loan.metrics.submittedAt - loan.metrics.startedAt) / 1000 : undefined
  const secs = (n: number) => t('assist.demo_secs', { count: Math.max(1, Math.round(n)) })

  return (
    <div role="group" aria-labelledby={`${id}-title`} className="px-3 pb-2 pt-2.5">
      <p id={`${id}-title`} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        {t('assist.demo_menu')}
      </p>
      <label htmlFor={id} className="mt-2 block text-[12px] font-semibold text-text-primary">
        {t('assist.demo_scenario')}
      </label>
      <select
        id={id}
        value={scenarioId}
        onChange={(e) => setScenario(e.target.value as ScenarioId)}
        className="mt-1 h-9 w-full rounded-xl bg-white px-2.5 text-[13px] text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:text-white dark:ring-white/15"
      >
        {SCENARIOS.map((s) => (
          <option key={s} value={s}>
            {t(`assist.scenario.${s}`)}
          </option>
        ))}
      </select>
      <p className="mt-1.5 text-[12px] leading-snug text-text-secondary">{t(`assist.scenario.${scenarioId}_desc`)}</p>
      <dl className="mt-2 space-y-0.5 text-[12px] text-text-secondary">
        <div className="flex items-center gap-1.5">
          <Timer aria-hidden className="h-3.5 w-3.5" />
          <dt>{t('assist.demo_to_review')}</dt>
          <dd className="font-semibold tabular-nums text-text-primary">{toReview !== undefined ? secs(toReview) : '—'}</dd>
        </div>
        <div className="flex items-center gap-1.5 pl-5">
          <dt>{t('assist.demo_to_submit')}</dt>
          <dd className="font-semibold tabular-nums text-text-primary">{toSubmit !== undefined ? secs(toSubmit) : '—'}</dd>
        </div>
      </dl>
      <p className="mt-1 pl-5 text-[12px] text-text-secondary">{t('assist.demo_target')}</p>
    </div>
  )
}

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTransactionTracker } from '../../tracking/trackerStore'
import { trackingRef, usd, type RolloverFrom } from '../txData'
import { AlertOptIn, NextSteps, Panel, ReviewList, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useRolloverDraft, useRolloverPayee } from './rolloverDraft'

/** Plain English for the tracker's record; the participant sees `labelKey` in their own language */
const DESCRIPTION: Record<RolloverFrom, string> = {
  former_401k: 'Rollover from a former 401(k)',
  former_403b: 'Rollover from a former 403(b)',
  former_457: 'Rollover from a former 457(b)',
  trad_ira: 'Rollover from a traditional IRA',
}

/** Step 4: every answer with Edit, what happens next, alerts, then submit */
export default function RolloverReview() {
  const { t } = useTranslation()
  const { finish } = useTxStep()
  const { d, set } = useRolloverDraft()
  const payee = useRolloverPayee()
  const track = useTransactionTracker((s) => s.track)
  const [busy, setBusy] = useState(false)
  // Guards a review page opened straight from a link, before the earlier steps were answered
  const hint =
    d.provider.trim().length < 2
      ? t('tx.rollover.provider_missing')
      : d.via === 'check' && !(d.checkFront && d.checkBack)
        ? t('tx.rollover.check_missing')
        : null

  const submit = () => {
    setBusy(true)
    const id = track({
      type: 'rollover',
      amount: d.estimate || undefined,
      description: DESCRIPTION[d.from],
      labelKey: 'tx.center.label.rollover_in',
      ref: trackingRef('RO'),
      alerts: d.alerts,
    })
    finish(id)
  }

  return (
    <>
      <StepIntro title={t('tx.rollover.review_title')} sub={t('tx.rollover.review_sub')} />

      <Panel>
        <ReviewList
          rows={[
            { label: t('tx.rollover.r_from'), value: t(`tx.rollover.from.${d.from}`), sub: d.provider.trim() || undefined, edit: 'start' },
            { label: t('tx.rollover.r_estimate'), value: d.estimate ? usd(d.estimate) : t('tx.rollover.r_none'), edit: 'start', strong: !!d.estimate },
            { label: t('tx.rollover.r_money'), value: t(`tx.rollover.money.${d.money}`), edit: 'money' },
            {
              label: t('tx.rollover.r_via'),
              value: t(`tx.rollover.via.${d.via}`),
              sub: d.via === 'provider' ? t('tx.rollover.r_payable', { payee }) : t('tx.rollover.r_check_added'),
              edit: 'send',
            },
            { label: t('tx.rollover.r_statement'), value: d.statementFile ?? t('tx.rollover.r_not_added'), edit: 'send' },
          ]}
        />
      </Panel>

      <Panel className="mt-4" title={t('tx.common.what_next')}>
        <NextSteps type="rollover" />
      </Panel>

      <Panel className="mt-4">
        <AlertOptIn value={d.alerts} onChange={(alerts) => set({ alerts })} />
      </Panel>

      <StepActions nextLabel={t('tx.common.submit')} disabled={!!hint} hint={hint} busy={busy} onNext={submit} />
    </>
  )
}

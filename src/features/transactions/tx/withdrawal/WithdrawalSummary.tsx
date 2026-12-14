import { useTranslation } from 'react-i18next'
import { usd } from '../txData'
import { Panel, Rows } from '../ui'
import { useWithdrawalDraft } from './withdrawalDraft'

/** What has been chosen so far, beside a step that has no figures of its own */
export function WithdrawalSummary() {
  const { t } = useTranslation()
  const { d, option, gross, taxes } = useWithdrawalDraft()
  if (!option) return null
  return (
    <Panel title={t('tx.withdrawal.summary_title')}>
      <Rows
        rows={[
          { label: t('tx.withdrawal.r_kind'), value: t(`tx.withdrawal.kind_${option.kind}`) },
          { label: t('tx.withdrawal.r_amount'), value: usd(gross, true) },
          { label: t('tx.withdrawal.r_taxes'), value: `−${usd(taxes.federal + taxes.state, true)}` },
          { label: t('tx.withdrawal.r_receive'), value: usd(taxes.net, true), strong: true },
          { label: t('tx.withdrawal.r_paid_to'), value: d.method === 'eft' ? t('tx.common.eft') : t('tx.common.check') },
        ]}
      />
    </Panel>
  )
}

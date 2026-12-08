import { useTranslation } from 'react-i18next'
import { usd } from '../txData'
import { ChoiceCard, ChoiceGroup, Panel, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useTransferDraft } from './transferDraft'

/** Step 1: move money already invested, or change where new contributions go */
export default function TransferWhat() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, holdings, balance, currentMix } = useTransferDraft()

  return (
    <>
      <StepIntro title={t('tx.transfer.what_title')} sub={t('tx.transfer.what_sub')} />

      <Panel>
        <ChoiceGroup label={t('tx.transfer.what_label')}>
          <ChoiceCard
            selected={d.kind === 'existing'}
            onSelect={() => set({ kind: 'existing' })}
            disabled={!holdings.length}
            title={t('tx.transfer.existing')}
            desc={t('tx.transfer.existing_desc')}
            aside={usd(balance)}
            asideSub={t('tx.transfer.balance')}
          />
          <ChoiceCard
            selected={d.kind === 'future'}
            onSelect={() => set({ kind: 'future' })}
            title={t('tx.transfer.future')}
            desc={t('tx.transfer.future_desc')}
            aside={t('tx.transfer.funds_count', { count: Object.keys(currentMix).length })}
            asideSub={t('tx.transfer.current_mix')}
          />
        </ChoiceGroup>
      </Panel>

      <StepActions
        onNext={() => {
          set({ kind: d.kind })
          next()
        }}
      />
    </>
  )
}

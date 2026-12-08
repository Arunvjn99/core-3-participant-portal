import { useTranslation } from 'react-i18next'
import { useProfileStore } from '@/features/profile/profileStore'
import type { AlertChannel } from '../../tracking/timeline'
import { ROLLOVER_PAYEE, type RolloverFrom, type RolloverMoney } from '../txData'
import { useTxFlow } from '../txFlowStore'
import { TX_STEPS } from '../txSteps'

/** How the money reaches the plan: the old provider sends it, or the participant already holds a check */
export type RolloverVia = 'provider' | 'check'

export interface RolloverDraft {
  from: RolloverFrom
  /** The company that holds the old account, e.g. "Fidelity" */
  provider: string
  /** Optional estimate in whole dollars; 0 when not given */
  estimate: number
  money: RolloverMoney
  via: RolloverVia
  checkFront?: string
  checkBack?: string
  statementFile?: string
  alerts: AlertChannel[]
}

export const ROLLOVER_STEPS = TX_STEPS.rollover

/** A traditional IRA can only bring pre-tax money into a 401(k) */
export const moneyAllowed = (from: RolloverFrom, money: RolloverMoney) => from !== 'trad_ira' || money === 'pre_tax' || money === 'unsure'

/** The rollover's answers so far, with sensible starting values */
export function useRolloverDraft() {
  const { data, set, clear } = useTxFlow<RolloverDraft>('rollover')
  const d: RolloverDraft = {
    from: 'former_401k',
    provider: '',
    estimate: 0,
    money: 'pre_tax',
    via: 'provider',
    alerts: ['email'],
    ...data,
  }
  if (!moneyAllowed(d.from, d.money)) d.money = 'pre_tax'
  return { d, set, clear }
}

/** Who the old provider makes the money out to: the plan's trustee, for the benefit of the participant */
export function useRolloverPayee(): string {
  const { t } = useTranslation()
  const first = useProfileStore((s) => s.personal.firstName)
  const last = useProfileStore((s) => s.personal.lastName)
  const name = `${first ?? ''} ${last ?? ''}`.trim() || t('tx.rollover.your_name')
  // The trustee line may already end in "FBO"; never print it twice
  return `${ROLLOVER_PAYEE.payTo.replace(/\s*FBO\s*$/i, '')} FBO ${name}`
}

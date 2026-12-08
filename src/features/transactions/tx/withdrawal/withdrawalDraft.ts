import { useMemo } from 'react'
import type { AlertChannel } from '../../tracking/timeline'
import {
  WITHDRAWAL_RULES,
  grossForNet,
  withdrawalOptions,
  withdrawalTaxes,
  type HardshipReason,
  type PayoutMethod,
  type WithdrawalKind,
  type WithdrawalOption,
} from '../txData'
import { useParticipantAge, useTxFlow } from '../txFlowStore'
import { TX_STEPS } from '../txSteps'

export interface WithdrawalDraft {
  kind?: WithdrawalKind
  /** Which figure the participant types: the amount taken out, or the amount they want to receive */
  entry: 'gross' | 'net'
  /** Amount taken out, before taxes */
  amount: number
  /** Amount to receive after withholding, when `entry` is 'net' */
  net: number
  method: PayoutMethod
  reason?: HardshipReason
  attestNeed: boolean
  attestAmount: boolean
  attestOther: boolean
  proofFile?: string
  noticeAck: boolean
  alerts: AlertChannel[]
  agreed: boolean
}

export const WITHDRAWAL_STEPS = TX_STEPS.withdrawal

/** English text kept with the tracked request (the Transaction Center shows `labelKey` in the participant's language) */
export const WITHDRAWAL_DESCRIPTION: Record<WithdrawalKind, string> = {
  hardship: 'Hardship withdrawal',
  rollover_aftertax: 'After-tax and rollover withdrawal',
  age_59: 'Age 59½ withdrawal',
  separation: 'Withdrawal after leaving the company',
}

/** A kind can be picked when it is open at the participant's age and holds at least the smallest withdrawal */
export const isOpen = (o: WithdrawalOption) => o.eligible && o.max >= WITHDRAWAL_RULES.minAmount

/** An age as the plan says it: 59.5 → "59½" */
export const ageText = (age: number) => (age % 1 === 0.5 ? `${Math.floor(age)}½` : String(age))

/** The withdrawal's answers so far with starting values, the kinds on offer, and the figures that follow from them */
export function useWithdrawalDraft() {
  const { data, set, clear } = useTxFlow<WithdrawalDraft>('withdrawal')
  const age = useParticipantAge()
  const options = useMemo(() => withdrawalOptions(age), [age])
  const d: WithdrawalDraft = {
    entry: 'gross',
    amount: WITHDRAWAL_RULES.minAmount,
    net: 0,
    method: 'eft',
    attestNeed: false,
    attestAmount: false,
    attestOther: false,
    noticeAck: false,
    alerts: ['email'],
    agreed: false,
    ...data,
  }

  /** The chosen kind, if it can still be taken */
  const option = options.find((o) => o.kind === d.kind && isOpen(o)) ?? null
  const kind = option?.kind ?? 'hardship'
  const min = WITHDRAWAL_RULES.minAmount
  const max = option?.max ?? 0
  /** The same range, as money received after withholding */
  const netMin = Math.ceil(withdrawalTaxes(min, kind, age).net)
  const netMax = Math.floor(withdrawalTaxes(max, kind, age).net)
  // Inside the range, rounding can never push the amount taken out past the most available
  const gross = d.entry === 'gross' ? d.amount : d.net > netMax ? grossForNet(d.net, kind) : Math.min(grossForNet(d.net, kind), max)
  const taxes = withdrawalTaxes(gross, kind, age)

  return { d, set, clear, age, options, option, limits: { min, max, netMin, netMax }, gross, taxes }
}

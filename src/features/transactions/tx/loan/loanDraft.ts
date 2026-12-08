import { useMemo } from 'react'
import type { AlertChannel } from '../../tracking/timeline'
import { LOAN_TERM_CHOICES, loanAvailability, type LoanKind, type PayoutMethod } from '../txData'
import { useTxFlow } from '../txFlowStore'
import { TX_STEPS } from '../txSteps'

export interface LoanDraft {
  kind: LoanKind
  amount: number
  months: number
  method: PayoutMethod
  signMode: 'esign' | 'upload'
  signedName: string
  agreementFile?: string
  purchaseFile?: string
  alerts: AlertChannel[]
  agreed: boolean
}

export const LOAN_STEPS = TX_STEPS.loan

/** The loan's answers so far, with sensible starting values, and what the participant can borrow today */
export function useLoanDraft() {
  const { data, set, clear } = useTxFlow<LoanDraft>('loan')
  const avail = useMemo(() => loanAvailability(), [])
  const d: LoanDraft = {
    kind: 'general',
    amount: Math.min(5_000, avail.available),
    months: 36,
    method: 'eft',
    signMode: 'esign',
    signedName: '',
    alerts: ['email'],
    agreed: false,
    ...data,
  }
  if (!LOAN_TERM_CHOICES[d.kind].includes(d.months)) d.months = LOAN_TERM_CHOICES[d.kind][d.kind === 'general' ? 2 : 1]
  return { d, set, clear, avail }
}

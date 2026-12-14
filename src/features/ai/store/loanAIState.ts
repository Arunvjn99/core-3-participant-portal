import { LOAN_RULES } from '@/features/transactions/tx/txData'

export type LoanAIStep =
  | 'eligibility'
  | 'simulation'
  | 'configuration'
  | 'fees'
  | 'documents'
  | 'review'
  | 'success'

export type LoanAIState = {
  step: LoanAIStep
  data: {
    amount?: number
    tenureMonths?: number
    purpose?: string
    paymentMethod?: string
  }
}

export const LOAN_AI_STATE_KEY = 'loanAI' as const

/** The plan's one-time loan fee, taken from the loan; the plan charges nothing else */
export const LOAN_PROCESSING_FEE: number = LOAN_RULES.originationFee
export const LOAN_OTHER_CHARGES: number = 0

export function netLoanAmount(principal: number): number {
  return Math.max(0, Math.round((principal - LOAN_PROCESSING_FEE - LOAN_OTHER_CHARGES) * 100) / 100)
}

import { assistantMessage } from '../messageUtils'
import { getUserFinancials, type UserFinancials } from '../userFinancials'
import { LOAN_RULES, txPlan } from '@/features/transactions/tx/txData'
import type { CoreAIStructuredPayload } from '../../types'
import type { LocalAIResult, LocalFlowState } from '../../store/flowTypes'
import { parseLoanInput, purposeDisplayLabel, type LoanFlowPurpose } from '../parseLoanInput'
import { isGuidedLoanContext, runGuidedLoanFlow, startGuidedLoanFlow } from './loanGuidedFlow'

function isAffirmative(input: string): boolean {
  return /^(yes|yeah|yep|sure|ok|okay|proceed|go|apply|continue|start)\b/i.test(input.trim())
}

function isNegative(input: string): boolean {
  return /^(no|nope|cancel|stop|never|not now)\b/i.test(input.trim())
}

function money(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

/** How the plan arrives at the most you can borrow, in the participant's own figures (loans come from the 401(k) alone) */
function loanLimitNote(f: UserFinancials): string {
  const half = txPlan().vested * LOAN_RULES.vestedShare
  const owed = f.outstandingLoans > 0 ? `, minus the ${money(f.outstandingLoans)} you still owe on your current loans` : ''
  return `That's the lesser of half the vested balance in your 401(k) (${money(half)}) or the ${money(LOAN_RULES.cap)} IRS limit${owed}.`
}

/** Why there is nothing to borrow right now */
function cannotBorrowMessage(f: UserFinancials): string {
  return [
    `You can't take a new loan right now.`,
    '',
    `Your plan allows up to ${LOAN_RULES.maxLoans} loans at a time and a smallest loan of ${money(LOAN_RULES.minAmount)}. ${loanLimitNote(f)}`,
    '',
    `If you need money sooner, I can walk you through a withdrawal instead.`,
  ].join('\n')
}

export function loanFlow(state: LocalFlowState, input: string, structured: CoreAIStructuredPayload | null = null): LocalAIResult {
  const trimmed = input.trim()
  let { amount, purpose } = parseLoanInput(trimmed)
  const financials = getUserFinancials()
  const maxLoan = financials.maxLoan
  const ctx = state.context

  if (state.step === 2) {
    if (isGuidedLoanContext(ctx)) return runGuidedLoanFlow(state, trimmed, structured)

    if (ctx.awaitingMaxConfirm === true) {
      const suggested = ctx.suggestedAmount as number
      const storedPurpose = (ctx.purpose as LoanFlowPurpose) ?? 'general'
      if (isAffirmative(trimmed)) return startGuidedLoanFlow(suggested, storedPurpose, financials)
      if (isNegative(trimmed)) return { messages: [assistantMessage('No problem. Try a smaller amount whenever you like, or say **apply loan** to see your numbers again.')], nextState: null }
      return { messages: [assistantMessage(`The most you can borrow right now is ${money(suggested)}. Want to go with that? Just yes or no.`)], nextState: { type: 'loan', step: 2, context: { ...ctx } } }
    }

    return { messages: [assistantMessage('What do you want to do — or say **apply loan** if you want to reset.')], nextState: null }
  }

  if (state.step === 0) {
    if (!financials.canBorrow) return { messages: [assistantMessage(cannotBorrowMessage(financials), { suggestions: ['Withdraw money'] })], nextState: null }
    if (amount != null) {
      if (amount <= maxLoan) return startGuidedLoanFlow(amount, purpose, financials)
      return {
        messages: [assistantMessage([`So you wanted ${money(amount)}, got it.`, '', `The most you can borrow right now is ${money(maxLoan)}. ${loanLimitNote(financials)}`, '', `Want to borrow ${money(maxLoan)} instead? Just say yes or no.`, '', `(I'm keeping your reason as ${purposeDisplayLabel(purpose)}.)`].join('\n'))],
        nextState: { type: 'loan', step: 2, context: { awaitingMaxConfirm: true, suggestedAmount: maxLoan, maxLoan, purpose } },
      }
    }
    return {
      messages: [assistantMessage([`Here is where your account stands today:`, '', `Total balance: ${money(financials.totalBalance)}`, `Vested balance (yours to keep): ${money(financials.vestedBalance)}`, `Most you can borrow now: ${money(maxLoan)}`, '', loanLimitNote(financials), '', `How much would you like to borrow? You can say something like "4500 for the house".`].join('\n'))],
      nextState: { type: 'loan', step: 1, context: { maxLoan } },
    }
  }

  if (state.step === 1) {
    const cap = (ctx.maxLoan as number) ?? maxLoan
    if (amount == null && /\b(max|maximum|as much as possible|highest|full eligible)\b/i.test(trimmed)) {
      amount = cap
      purpose = parseLoanInput(trimmed).purpose
    }
    if (amount == null) return { messages: [assistantMessage('I need an actual number — 3000, $4,500, whatever — or say **max** if you want the ceiling.')], nextState: { type: 'loan', step: 1, context: { ...ctx } } }
    if (amount <= cap) return startGuidedLoanFlow(amount, purpose, financials)
    return {
      messages: [assistantMessage([`${money(amount)} is more than you can borrow right now. The most available is ${money(cap)}.`, '', `Want to borrow ${money(cap)} instead? Yes or no works.`, '', `(Still tagging this as ${purposeDisplayLabel(purpose)}.)`].join('\n'))],
      nextState: { type: 'loan', step: 2, context: { awaitingMaxConfirm: true, suggestedAmount: cap, maxLoan: cap, purpose } },
    }
  }

  return { messages: [], nextState: null }
}

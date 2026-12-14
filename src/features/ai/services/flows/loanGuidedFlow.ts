import { assistantMessage } from '../messageUtils'
import { getUserFinancials } from '../userFinancials'
import type { CoreAIStructuredPayload, LoanSimulatorCardPayload, SelectionCardPayload, FeesCardPayload, DocumentUploadCardPayload, ReviewCardPayload, SuccessCardPayload } from '../../types'
import { LOAN_AI_STATE_KEY, LOAN_PROCESSING_FEE, LOAN_OTHER_CHARGES, netLoanAmount, type LoanAIState } from '../../store/loanAIState'
import type { LocalAIResult, LocalFlowState } from '../../store/flowTypes'
import { LOAN_AI_ANNUAL_RATE_PERCENT, LOAN_AI_TENURE_MONTHS, generateSchedule } from '../emiCalculator'
import { purposeToLoanTypeId, type LoanFlowPurpose } from '../parseLoanInput'
import { LOAN_RULES, type LoanKind } from '@/features/transactions/tx/txData'

function money(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function disbursementLabel(method: 'eft' | 'check'): string {
  return method === 'eft' ? 'Bank transfer (ACH)' : 'Check (mailed)'
}

/** The plan's term range for the loan's purpose: up to 5 years, or 15 for a home purchase */
function loanTerms(loanAI: LoanAIState): { minMonths: number; maxMonths: number } {
  const kind = purposeToLoanTypeId((loanAI.data.purpose ?? 'general') as LoanFlowPurpose) as LoanKind
  return LOAN_RULES.terms[kind] ?? LOAN_RULES.terms.general
}

function clampTenure(months: number, min = 12, max = 60, step = 12): number {
  const s = Math.round(months / step) * step
  return Math.min(max, Math.max(min, s))
}

function guidedNextState(loanAI: LoanAIState, extra: Record<string, unknown> = {}): LocalFlowState {
  return { type: 'loan', step: 2, context: { guided: true, [LOAN_AI_STATE_KEY]: loanAI, ...extra } }
}

function buildSimulatorPayload(loanAI: LoanAIState, maxLoan: number): LoanSimulatorCardPayload {
  // The plan's own limits: the smallest loan, the amount step and the term range the loan pages use
  const maxAmount = maxLoan
  const minAmount = Math.min(LOAN_RULES.minAmount, maxAmount)
  const step = LOAN_RULES.step
  const rawAmt = loanAI.data.amount ?? maxAmount
  const snapped = Math.round(rawAmt / step) * step
  const amount = Math.min(maxAmount, Math.max(minAmount, snapped))
  const terms = loanTerms(loanAI)
  const tenureMonths = clampTenure(loanAI.data.tenureMonths ?? LOAN_AI_TENURE_MONTHS, terms.minMonths, terms.maxMonths)
  return { amount, minAmount, maxAmount, annualRatePercent: LOAN_AI_ANNUAL_RATE_PERCENT, tenureMonths, minTenureMonths: terms.minMonths, maxTenureMonths: terms.maxMonths, tenureStep: 12, amountStep: step }
}

function buildReviewPayload(loanAI: LoanAIState): ReviewCardPayload {
  const amt = loanAI.data.amount ?? 0
  const tenureMonths = loanAI.data.tenureMonths ?? LOAN_AI_TENURE_MONTHS
  const method = (loanAI.data.paymentMethod === 'check' ? 'check' : 'eft') as 'eft' | 'check'
  const { emi: monthlyPayment, rows } = generateSchedule(amt, LOAN_AI_ANNUAL_RATE_PERCENT, tenureMonths, 3)
  return { title: 'Almost there — review & submit', amount: amt, netAmount: netLoanAmount(amt), tenureMonths, monthlyPayment, annualRatePercent: LOAN_AI_ANNUAL_RATE_PERCENT, disbursementLabel: disbursementLabel(method), schedulePreview: rows }
}

function loanPayloadFromState(loan: LoanAIState) {
  const amount = loan.data.amount ?? 0
  const purposeStr = loan.data.purpose ?? 'general'
  return { amount, purpose: purposeStr, loanType: purposeToLoanTypeId(purposeStr as LoanFlowPurpose) }
}

function isAffirmative(input: string): boolean {
  return /^(yes|yeah|yep|sure|ok|okay|proceed|go|continue|start|next)\b/i.test(input.trim())
}

function isNegative(input: string): boolean {
  return /^(no|nope|cancel|stop|never|not now)\b/i.test(input.trim())
}

export function startGuidedLoanFlow(amount: number, purpose: string, financials: ReturnType<typeof getUserFinancials>): LocalAIResult {
  const loanAI: LoanAIState = { step: 'eligibility', data: { amount, purpose } }
  return {
    messages: [
      assistantMessage(
        [`Here is a quick summary based on your current account:`, '', `Vested balance: ${money(financials.vestedBalance)}`, `Most you can borrow now: ${money(financials.maxLoan)}`, '', `A loan at this amount is within your eligible range. Select Continue when you are ready to review repayment terms.`].join('\n'),
        { suggestions: ['Continue', 'Tell me more'] },
      ),
    ],
    nextState: guidedNextState(loanAI, { maxLoan: financials.maxLoan }),
  }
}

export function runGuidedLoanFlow(state: LocalFlowState, input: string, structured: CoreAIStructuredPayload | null = null): LocalAIResult {
  const trimmed = input.trim()
  const ctx = state.context
  const loanAI = ctx[LOAN_AI_STATE_KEY] as LoanAIState
  const financials = getUserFinancials()
  const maxLoan = financials.maxLoan

  if (structured) {
    if (loanAI.step === 'simulation' && structured.action === 'loan_simulator_continue') {
      const p = buildSimulatorPayload(loanAI, maxLoan)
      const step = p.amountStep ?? 100
      let amount = Math.round(structured.amount / step) * step
      amount = Math.min(p.maxAmount, Math.max(p.minAmount, amount))
      const tenureMonths = clampTenure(structured.tenureMonths, p.minTenureMonths, p.maxTenureMonths)
      const nextLoan: LoanAIState = { ...loanAI, step: 'configuration', data: { ...loanAI.data, amount, tenureMonths } }
      const payload: SelectionCardPayload = { title: 'Where should we send it?', options: [{ label: 'Bank transfer (ACH)', value: 'eft' }, { label: 'Check (mailed)', value: 'check' }], insight: 'ACH is usually quickest; a mailed check often lands in about 5–7 business days.' }
      return { messages: [assistantMessage('Please select your preferred disbursement method below.', { interactiveType: 'selection_card', interactivePayload: payload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }

    if (loanAI.step === 'configuration' && structured.action === 'selection_card_pick') {
      const method = structured.value
      const amount = loanAI.data.amount ?? 0
      const nextLoan: LoanAIState = { ...loanAI, step: 'fees', data: { ...loanAI.data, paymentMethod: method } }
      const feesPayload: FeesCardPayload = { title: 'Fees at a glance', processingFee: LOAN_PROCESSING_FEE, otherCharges: LOAN_OTHER_CHARGES, principal: amount, netAmount: netLoanAmount(amount), disbursementLabel: disbursementLabel(method) }
      return { messages: [assistantMessage('Please review the applicable fees before proceeding. These will be deducted from your loan disbursement.', { interactiveType: 'fees_card', interactivePayload: feesPayload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }

    if (loanAI.step === 'fees' && structured.action === 'fees_card_continue') {
      const nextLoan: LoanAIState = { ...loanAI, step: 'documents' }
      const docPayload: DocumentUploadCardPayload = { title: 'Documents required', items: ['Bank proof', 'Promissory note', 'Spousal consent (if applicable)'], helper: 'You can upload now or complete this step later in the loan centre.' }
      return { messages: [assistantMessage('Please provide the required documents to proceed. You may also complete this step later in the loan centre.', { interactiveType: 'document_upload_card', interactivePayload: docPayload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }

    if (loanAI.step === 'documents' && structured.action === 'document_upload_card_continue') {
      const nextLoan: LoanAIState = { ...loanAI, step: 'review' }
      return { messages: [assistantMessage('Please review your loan details carefully before submitting. You can make changes before confirming.', { interactiveType: 'loan_review_card', interactivePayload: buildReviewPayload(nextLoan) })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }

    if (loanAI.step === 'review' && (structured.action === 'review_card_submit' || structured.action === 'SUBMIT_LOAN')) {
      const nextLoan: LoanAIState = { ...loanAI, step: 'success' }
      const successPayload: SuccessCardPayload = { title: 'Request submitted successfully', description: 'Your loan application has been received.', processingTime: `Usually ${LOAN_RULES.processingDays} business days from approval`, reassuranceMessage: 'A confirmation email will be sent to your registered address.', actionLabel: 'Go to loan centre' }
      return { messages: [assistantMessage('Your loan application has been submitted. Please review the next steps below.', { interactiveType: 'loan_success_card', interactivePayload: successPayload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }

    if (loanAI.step === 'success' && structured.action === 'success_card_dismiss') {
      return { messages: [], nextState: null, navigate: '/transactions/loan' }
    }

    return { messages: [assistantMessage('Please use the options on the card above to continue, or type **apply loan** to restart the flow.')], nextState: guidedNextState(loanAI, { maxLoan }) }
  }

  if (loanAI.step === 'eligibility') {
    if (isNegative(trimmed)) return { messages: [assistantMessage('Understood — you can return to the loan flow whenever you are ready.')], nextState: null }
    return { messages: [assistantMessage('Use the simulator below to adjust your loan amount and repayment period. Your estimated monthly payment will update automatically.', { interactiveType: 'loan_simulator_card', interactivePayload: buildSimulatorPayload({ ...loanAI, step: 'simulation' }, maxLoan) })], nextState: guidedNextState({ ...loanAI, step: 'simulation' }, { maxLoan }) }
  }

  if (loanAI.step === 'simulation') {
    if (isNegative(trimmed)) return { messages: [assistantMessage('Understood — type **apply loan** whenever you would like to restart.')], nextState: null }
    if (isAffirmative(trimmed)) {
      const p = buildSimulatorPayload(loanAI, maxLoan)
      const nextLoan: LoanAIState = { ...loanAI, step: 'configuration', data: { ...loanAI.data, amount: p.amount, tenureMonths: p.tenureMonths } }
      const payload: SelectionCardPayload = { title: 'Select disbursement method', options: [{ label: 'Bank transfer (ACH)', value: 'eft' }, { label: 'Check (mailed)', value: 'check' }], insight: 'ACH transfers are typically processed within 1–3 business days; mailed cheques usually arrive within 5–7 business days.' }
      return { messages: [assistantMessage('Please select your preferred method for receiving the loan funds.', { interactiveType: 'selection_card', interactivePayload: payload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }
    return { messages: [assistantMessage('Adjust the sliders to find an amount and repayment period that works for you. Type **continue** when you are ready to proceed.', { interactiveType: 'loan_simulator_card', interactivePayload: buildSimulatorPayload(loanAI, maxLoan) })], nextState: guidedNextState(loanAI, { maxLoan }) }
  }

  if (loanAI.step === 'review') {
    if (isAffirmative(trimmed)) {
      const nextLoan: LoanAIState = { ...loanAI, step: 'success' }
      const successPayload: SuccessCardPayload = { title: 'Sent — you\'re in the queue', description: 'We\'ve got your request.', processingTime: `Usually ${LOAN_RULES.processingDays} business days from approval`, reassuranceMessage: 'You\'ll get an email so it\'s not just floating in the void.', actionLabel: 'Go to loan center' }
      return { messages: [assistantMessage('Your application has been submitted successfully.', { interactiveType: 'loan_success_card', interactivePayload: successPayload })], nextState: guidedNextState(nextLoan, { maxLoan }) }
    }
    return { messages: [assistantMessage('Please confirm your details on the card above, then select Submit — or type **yes** to proceed.', { interactiveType: 'loan_review_card', interactivePayload: buildReviewPayload(loanAI) })], nextState: guidedNextState(loanAI, { maxLoan }) }
  }

  return { messages: [assistantMessage('The card above has the buttons — or **apply loan** starts you over.')], nextState: guidedNextState(loanAI, { maxLoan }) }
}

export function isGuidedLoanContext(ctx: Record<string, unknown>): boolean {
  return ctx.guided === true && ctx[LOAN_AI_STATE_KEY] != null
}

void loanPayloadFromState

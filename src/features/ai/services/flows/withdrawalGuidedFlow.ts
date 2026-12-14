import i18n from '@/core/i18n'
import {
  PAYOUT_DAYS,
  WITHDRAWAL_RULES,
  taxablePctFor,
  usd,
  withdrawalOptions,
  withdrawalTaxes,
  type WithdrawalKind,
} from '@/features/transactions/tx/txData'
import { assistantMessage } from '../messageUtils'
import { getUserFinancials, participantAge } from '../userFinancials'
import type {
  CoreAIStructuredPayload,
  SelectionCardPayload,
  SuccessCardPayload,
  WithdrawalReviewPayload,
  WithdrawalSliderPayload,
  WithdrawalTypeCardPayload,
} from '../../types'
import { WITHDRAWAL_AI_STATE_KEY, type WithdrawalAIState } from '../../store/withdrawalAIState'
import type { LocalAIResult, LocalFlowState } from '../../store/flowTypes'

const KINDS: WithdrawalKind[] = ['hardship', 'rollover_aftertax', 'age_59', 'separation']
const asKind = (id?: string): WithdrawalKind => (KINDS.includes(id as WithdrawalKind) ? (id as WithdrawalKind) : 'hardship')

/** An age as the plan says it: 59.5 → "59½" */
const ageText = (age: number) => (age % 1 === 0.5 ? `${Math.floor(age)}½` : String(age))

/** Share of a withdrawal of this kind withheld for federal and state tax, in %, as the withdrawal pages work it out */
function withholdingPct(kind: WithdrawalKind): number {
  return (taxablePctFor(kind) * (WITHDRAWAL_RULES.federalPct[kind] + WITHDRAWAL_RULES.statePct)) / 100
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10

/** Most the participant can take out under this kind of withdrawal */
function kindMax(kind: WithdrawalKind): number {
  return withdrawalOptions(participantAge()).find((o) => o.kind === kind)?.max ?? getUserFinancials().maxWithdrawal
}

function money(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function withdrawalNextState(withdrawalAI: WithdrawalAIState): LocalFlowState {
  return { type: 'withdrawal', step: 1, context: { guided: true, [WITHDRAWAL_AI_STATE_KEY]: withdrawalAI } }
}

/** The withdrawal kinds the plan offers a participant who is still working, with what each one allows */
function typeSelectionPayload(): WithdrawalTypeCardPayload {
  return {
    options: withdrawalOptions(participantAge()).map((o) => {
      const open = o.eligible && o.max >= WITHDRAWAL_RULES.minAmount
      return {
        id: o.kind,
        label: i18n.t(`tx.withdrawal.kind_${o.kind}`),
        description: i18n.t(`tx.withdrawal.kind_${o.kind}_desc`),
        eligible: open,
        note: open
          ? `${usd(o.max)} ${i18n.t('tx.withdrawal.available')}`
          : !o.eligible && o.opensAtAge != null
            ? i18n.t('tx.withdrawal.opens_at', { age: ageText(o.opensAtAge) })
            : i18n.t('tx.withdrawal.none_available'),
      }
    }),
  }
}

function withdrawalSliderPayload(max: number, value: number, withdrawalType?: string, withdrawalTypeLabel?: string): WithdrawalSliderPayload {
  const min = Math.min(WITHDRAWAL_RULES.minAmount, max)
  const amt = Math.min(max, Math.max(min, value))
  const { federal, state, net } = withdrawalTaxes(amt, asKind(withdrawalType), participantAge())
  return { min, max, value: amt, tax: Math.round(federal + state), net: Math.round(net), withdrawalType, withdrawalTypeLabel, withholdingPct: withholdingPct(asKind(withdrawalType)) }
}

/** A starting amount for the slider: half the most allowed, in whole hundreds */
const startAmount = (max: number) => Math.max(Math.min(WITHDRAWAL_RULES.minAmount, max), Math.floor(max / 2 / 100) * 100)

function methodPayload(): SelectionCardPayload {
  return {
    title: 'How should we send the funds?',
    options: [
      { label: 'Bank transfer (ACH)', value: 'eft', description: `Usually arrives in ${PAYOUT_DAYS.eft} business days` },
      { label: 'Check by mail', value: 'check', description: `Usually arrives in ${PAYOUT_DAYS.check} business days` },
    ],
    insight: 'ACH is the fastest and most secure option.',
  }
}

function withdrawalReviewPayload(withdrawalAI: WithdrawalAIState): WithdrawalReviewPayload {
  const kind = asKind(withdrawalAI.data.withdrawalType)
  const amount = withdrawalAI.data.amount ?? WITHDRAWAL_RULES.minAmount
  const { federal, state, net } = withdrawalTaxes(amount, kind, participantAge())
  return {
    amount,
    tax: Math.round(federal + state),
    net: Math.round(net),
    withdrawalType: withdrawalAI.data.withdrawalType,
    withdrawalTypeLabel: withdrawalAI.data.withdrawalTypeLabel,
    withholdingPct: withholdingPct(kind),
    method: withdrawalAI.data.method,
  }
}

function buildSuccessPayload(method?: 'eft' | 'check'): SuccessCardPayload {
  return {
    title: 'Withdrawal submitted successfully',
    description: 'Your request is being processed.',
    processingTime: `${PAYOUT_DAYS[method ?? 'eft']} business days`,
    reassuranceMessage: "We'll email you when the transfer is complete. You can track the status in the transactions center.",
    actionLabel: 'View transactions',
  }
}

export function startWithdrawalGuidedFlow(): LocalAIResult {
  const withdrawalAI: WithdrawalAIState = { step: 'type_selection' as WithdrawalAIState['step'], data: {} }
  return {
    messages: [
      assistantMessage(
        'To get started, I need to know the type of withdrawal you need. Different types have different rules and eligibility requirements.',
        {
          interactiveType: 'withdrawal_type_card',
          interactivePayload: typeSelectionPayload(),
          flowStep: { current: 1, total: 4, label: 'Withdrawal Type' },
        },
      ),
    ],
    nextState: withdrawalNextState(withdrawalAI),
  }
}

export function runWithdrawalGuidedFlow(
  state: LocalFlowState,
  _input: string,
  structured: CoreAIStructuredPayload | null,
): LocalAIResult {
  const ctx = state.context
  const withdrawalAI = ctx[WITHDRAWAL_AI_STATE_KEY] as WithdrawalAIState
  if (structured) {
    // Step 1 → 2: Type selected, move to amount
    if (structured.action === 'withdrawal_type_selected') {
      const next: WithdrawalAIState = {
        ...withdrawalAI,
        step: 'amount_selection',
        data: { withdrawalType: structured.withdrawalType, withdrawalTypeLabel: structured.withdrawalTypeLabel },
      }
      const kind = asKind(structured.withdrawalType)
      const max = kindMax(kind)
      const age = participantAge()
      const penalty = age < WITHDRAWAL_RULES.earlyPenaltyAge
        ? ` Because you're under ${ageText(WITHDRAWAL_RULES.earlyPenaltyAge)}, you'll likely also owe a ${WITHDRAWAL_RULES.earlyPenaltyPct}% early withdrawal penalty on the taxable part when you file.`
        : ''
      return {
        messages: [
          assistantMessage(
            `${structured.withdrawalTypeLabel}, got it. You can take out up to ${money(max)}. Set your amount below. About ${oneDecimal(withholdingPct(kind))}% is withheld for federal and state taxes before you're paid.${penalty}`,
            {
              interactiveType: 'withdrawal_slider_card',
              interactivePayload: withdrawalSliderPayload(max, startAmount(max), structured.withdrawalType, structured.withdrawalTypeLabel),
              flowStep: { current: 2, total: 4, label: 'Set Amount' },
            },
          ),
        ],
        nextState: withdrawalNextState(next),
      }
    }

    // Step 2 → 3: Amount set, move to delivery method
    if (withdrawalAI.step === 'amount_selection' && structured.action === 'withdrawal_amount_continue') {
      const next: WithdrawalAIState = {
        ...withdrawalAI,
        step: 'method',
        data: { ...withdrawalAI.data, amount: structured.value },
      }
      return {
        messages: [
          assistantMessage(`${money(structured.value)} — noted. How do you want to receive the funds?`, {
            interactiveType: 'selection_card',
            interactivePayload: methodPayload(),
            flowStep: { current: 3, total: 4, label: 'Delivery Method' },
          }),
        ],
        nextState: withdrawalNextState(next),
      }
    }

    // Step 3 → 4: Method set, show review
    if (withdrawalAI.step === 'method' && structured.action === 'selection_card_pick') {
      const next: WithdrawalAIState = {
        ...withdrawalAI,
        step: 'review',
        data: { ...withdrawalAI.data, method: structured.value },
      }
      return {
        messages: [
          assistantMessage("One last look before we process this. Check the numbers and confirm when you're ready.", {
            interactiveType: 'withdrawal_review_card',
            interactivePayload: withdrawalReviewPayload(next),
            flowStep: { current: 4, total: 4, label: 'Review & Confirm' },
          }),
        ],
        nextState: withdrawalNextState(next),
      }
    }

    // Step 4: Submit
    if (withdrawalAI.step === 'review' && structured.action === 'withdrawal_review_submit') {
      const next: WithdrawalAIState = { ...withdrawalAI, step: 'success' }
      return {
        messages: [
          assistantMessage('Your withdrawal request has been submitted.', {
            interactiveType: 'success_card',
            interactivePayload: buildSuccessPayload(withdrawalAI.data.method),
          }),
        ],
        nextState: withdrawalNextState(next),
      }
    }

    if (withdrawalAI.step === 'success' && structured.action === 'success_card_dismiss') {
      return { messages: [], nextState: null, navigate: '/transactions' }
    }
  }

  // Text fallback: re-show the current step
  const fallbackMax = kindMax(asKind(withdrawalAI.data.withdrawalType))
  const fallbackMap: Record<
    string,
    { type: string; payload: unknown; step: { current: number; total: number; label: string } }
  > = {
    type_selection: { type: 'withdrawal_type_card', payload: typeSelectionPayload(), step: { current: 1, total: 4, label: 'Withdrawal Type' } },
    amount_selection: {
      type: 'withdrawal_slider_card',
      payload: withdrawalSliderPayload(fallbackMax, withdrawalAI.data.amount ?? startAmount(fallbackMax), withdrawalAI.data.withdrawalType, withdrawalAI.data.withdrawalTypeLabel),
      step: { current: 2, total: 4, label: 'Set Amount' },
    },
    method: { type: 'selection_card', payload: methodPayload(), step: { current: 3, total: 4, label: 'Delivery Method' } },
    review: { type: 'withdrawal_review_card', payload: withdrawalReviewPayload(withdrawalAI), step: { current: 4, total: 4, label: 'Review & Confirm' } },
    success: { type: 'success_card', payload: buildSuccessPayload(withdrawalAI.data.method), step: { current: 4, total: 4, label: 'Complete' } },
  }

  const current = fallbackMap[withdrawalAI.step as string]
  if (current) {
    return {
      messages: [
        assistantMessage('Use the panel to continue your withdrawal request.', {
          interactiveType: current.type,
          interactivePayload: current.payload,
          flowStep: current.step,
        }),
      ],
      nextState: withdrawalNextState(withdrawalAI),
    }
  }

  return { messages: [assistantMessage("Let's start your withdrawal. Pick the type that applies to you.")], nextState: withdrawalNextState({ step: 'type_selection' as WithdrawalAIState['step'], data: {} }) }
}

export function isWithdrawalGuidedContext(ctx: Record<string, unknown>): boolean {
  return ctx.guided === true && ctx[WITHDRAWAL_AI_STATE_KEY] != null
}

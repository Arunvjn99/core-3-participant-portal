import { create } from 'zustand'
import { usd, type HardshipReason } from '@/features/transactions/tx/txData'
import { scenarioFor, type ScenarioId } from './scenarios'
import {
  amountStatus,
  currentLoanRate,
  lookupLoan,
  lookupWithdrawal,
  permissionsNeeded,
  type InServiceKind,
  type LoanCheckId,
  type LoanLookup,
  type LoanStop,
  type ParticipantRecord,
  type Permission,
  type WithdrawalLookup,
} from './services/planService'
import { quoteChanges, quoteLoan, type LoanQuote, type QuoteChange } from './services/quoteService'
import { RequestTimeout, TIMING, decideRequest, lookupRequest, submitLoanRequest, wait, type Decision, type LoanRequest } from './services/requestService'
import { classify, parseAmount, parseTermMonths } from './script'

/**
 * The scripted assistant: a state machine for each task that turns the participant's words and taps into calls to
 * the plan, quote and request services, and records the conversation as typed messages for Ask CORE AI to draw.
 * It holds no plan rules and does no math of its own; it never picks an amount or a term, and never approves.
 * It asks only for what isn't on file: an amount, then a term (offered as quick replies, none picked or suggested),
 * and only then shows the review card.
 */

export type Task = 'loan' | 'withdrawal'

export type ReplyId = 'ask_5000' | 'ask_withdraw' | 'go_loan' | 'go_withdrawal' | `term_${number}` | `reason_${HardshipReason}`

type Vars = Record<string, string | number>

export type Msg =
  | { id: number; from: 'user'; text: string }
  | { id: number; from: 'user'; key: string; vars?: Vars }
  | { id: number; from: 'assistant'; type: 'text'; key: string; vars?: Vars }
  | { id: number; from: 'assistant'; type: 'lookup'; task: Task; checks: string[]; done: number; failedAt?: string }
  | { id: number; from: 'assistant'; type: 'permission'; permission: Permission }
  | { id: number; from: 'assistant'; type: 'range'; amount: number; status: 'below' | 'above' }
  | { id: number; from: 'assistant'; type: 'review' }
  | { id: number; from: 'assistant'; type: 'stopped'; stop: LoanStop | { ok: false; reason: 'declined'; permission: Permission } }
  | { id: number; from: 'assistant'; type: 'receipt' }
  | { id: number; from: 'assistant'; type: 'w_options'; onlyAvailable: boolean }
  | { id: number; from: 'assistant'; type: 'w_blocked'; kind: InServiceKind }
  | { id: number; from: 'assistant'; type: 'w_ready' }

export type AssistantMsg = Extract<Msg, { from: 'assistant' }>
export type CardType = Exclude<AssistantMsg['type'], 'text'>

export type LoanStage = 'ask' | 'permission' | 'lookup' | 'range' | 'term' | 'review' | 'confirming' | 'submitting' | 'checking' | 'receipt' | 'stopped'

export interface LoanState {
  stage: LoanStage
  messages: Msg[]
  replies: ReplyId[]
  /** The amount the participant asked for */
  amount?: number
  /** The term the participant picked; never set by the assistant */
  months?: number
  granted: Permission[]
  lookup?: LoanLookup
  /** The quote on the review card, once a term is picked */
  quote?: LoanQuote
  /** The participant has reviewed the details and disclosures as they stand now */
  ack: boolean
  signedAt?: number
  /** What changed since the last review, and why */
  changes?: { reason: 'edit' | 'rate'; list: QuoteChange[] }
  /** One key for this request: every send and retry uses it, so the service creates at most one request */
  key: string
  request?: LoanRequest
  decision?: Decision
  submitError?: 'not_found'
  metrics: {
    /** The participant asked their question */
    askedAt?: number
    /** Every field on the review card had a value for the first time */
    reviewReadyAt?: number
    submittedAt?: number
    /** Fields the participant typed or picked (amount, term), each counted once */
    fields: string[]
  }
}

export type WithdrawalStage = 'ask' | 'lookup' | 'options' | 'reason' | 'ready' | 'blocked'

export interface WithdrawalState {
  stage: WithdrawalStage
  messages: Msg[]
  replies: ReplyId[]
  lookup?: WithdrawalLookup
  selected?: InServiceKind
  reason?: HardshipReason
}

interface AssistantStore {
  task: Task
  scenarioId: ScenarioId
  loan: LoanState
  withdrawal: WithdrawalState

  /** Shows a task's conversation, greeting the participant the first time */
  setTask: (task: Task) => void
  setScenario: (id: ScenarioId) => void
  /** Text the participant typed */
  send: (text: string) => Promise<void>
  reply: (id: ReplyId) => Promise<void>

  answerPermission: (allow: boolean) => Promise<void>
  setAmount: (amount: number) => { ok: true } | { ok: false; status: 'below' | 'above' }
  /** The participant's answer to "Which repayment term would you like?": brings up the review card */
  chooseTerm: (months: number) => void
  /** A new term on the review card */
  setMonths: (months: number) => void
  setAck: (ack: boolean) => void
  sign: () => void
  confirm: () => Promise<void>
  resetLoan: () => void

  chooseWithdrawal: (kind: InServiceKind) => void
  chooseReason: (reason: HardshipReason) => void
  /** From a blocked or chosen type, back to the types that are open */
  changeOption: () => void
  resetWithdrawal: () => void
}

/* ───────────────────────── Wiring ───────────────────────── */

let readRecord: () => ParticipantRecord = () => {
  throw new Error('No participant record source: call setRecordSource first')
}

/** Where the participant's record comes from: the portal's stores in the app, a fixture in tests */
export function setRecordSource(fn: () => ParticipantRecord) {
  readRecord = fn
}

let nextId = 1
const now = () => Date.now()
const newKey = () => `loan-${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const freshLoan = (): LoanState => ({ stage: 'ask', messages: [], replies: [], granted: [], ack: false, key: newKey(), metrics: { fields: [] } })
const freshWithdrawal = (): WithdrawalState => ({ stage: 'ask', messages: [], replies: [] })

type NewMsg = Msg extends infer M ? (M extends Msg ? Omit<M, 'id'> : never) : never

export const LOAN_CHECKS: LoanCheckId[] = ['offered', 'limit', 'existing', 'terms', 'pay_schedule', 'documents']
const WITHDRAWAL_CHECKS = ['types', 'age', 'money']

/** Which lookup check a stop surfaces at, so the lookup card shows where it stopped */
const stopsAt = (stop: LoanStop): LoanCheckId => (stop.reason === 'not_available' ? (stop.why === 'max_loans' ? 'existing' : 'limit') : stop.reason === 'needs_permission' ? 'documents' : 'pay_schedule')

/** The review card can be confirmed: a term picked, the details reviewed as they stand, and any signature given */
export function canConfirm(s: LoanState): boolean {
  return s.stage === 'review' && !!s.quote && s.ack && (!s.lookup?.signatureRequired || !!s.signedAt)
}

/** Seconds from the participant's question to a complete review, once there is one */
export const secondsToReview = (s: LoanState) =>
  s.metrics.askedAt !== undefined && s.metrics.reviewReadyAt !== undefined ? (s.metrics.reviewReadyAt - s.metrics.askedAt) / 1000 : undefined

export const useAssistant = create<AssistantStore>()((set, get) => {
  const loan = () => get().loan
  const patchLoan = (p: Partial<LoanState>) => set((s) => ({ loan: { ...s.loan, ...p } }))
  const pushLoan = (...msgs: NewMsg[]) => set((s) => ({ loan: { ...s.loan, messages: [...s.loan.messages, ...msgs.map((m) => ({ ...m, id: nextId++ }) as Msg)] } }))
  const patchW = (p: Partial<WithdrawalState>) => set((s) => ({ withdrawal: { ...s.withdrawal, ...p } }))
  const pushW = (...msgs: NewMsg[]) =>
    set((s) => ({ withdrawal: { ...s.withdrawal, messages: [...s.withdrawal.messages, ...msgs.map((m) => ({ ...m, id: nextId++ }) as Msg)] } }))
  const scenario = () => scenarioFor(get().scenarioId)
  const touch = (field: string) => {
    const m = loan().metrics
    if (!m.fields.includes(field)) patchLoan({ metrics: { ...m, fields: [...m.fields, field] } })
  }

  /** Ticks the lookup card's checks off one by one, up to where it stopped */
  const animateLookup = async (msgId: number, task: Task, checks: string[], failedAt?: string) => {
    const upTo = failedAt ? checks.indexOf(failedAt) : checks.length
    const update = (done: number, failed?: string) => {
      const key = task === 'loan' ? 'loan' : 'withdrawal'
      set((s) => ({
        [key]: { ...s[key], messages: s[key].messages.map((m) => (m.id === msgId && 'type' in m && m.type === 'lookup' ? { ...m, done, failedAt: failed } : m)) },
      }))
    }
    for (let i = 1; i <= upTo; i++) {
      await wait(TIMING.lookupStepMs)
      update(i)
    }
    if (failedAt) {
      await wait(TIMING.lookupStepMs)
      update(upTo, failedAt)
    }
  }

  const greet = (task: Task) => {
    if (task === 'loan' && !loan().messages.length) {
      pushLoan(
        { from: 'assistant', type: 'text', key: 'assist.loan.hello', vars: { name: readRecord().firstName } },
        { from: 'assistant', type: 'text', key: 'assist.loan.ask_amount' },
      )
      // A suggestion to tap, not a message already sent
      patchLoan({ replies: ['ask_5000'] })
    }
    if (task === 'withdrawal' && !get().withdrawal.messages.length) {
      pushW(
        { from: 'assistant', type: 'text', key: 'assist.w.hello', vars: { name: readRecord().firstName } },
        { from: 'assistant', type: 'text', key: 'assist.w.ask' },
      )
      patchW({ replies: ['ask_withdraw'] })
    }
  }

  /** Reprices the review card from the amount and term, and asks for a fresh review when anything changed */
  const requote = (reason: 'edit' | 'rate', ratePct?: number) => {
    const s = loan()
    if (!s.lookup || s.amount === undefined || s.months === undefined) return
    const next = quoteLoan({
      amount: s.amount,
      months: s.months,
      ratePct: ratePct ?? s.quote?.ratePct ?? s.lookup.ratePct,
      originationFee: s.lookup.originationFee,
      payFrequency: s.lookup.payFrequency,
    })
    if (!s.quote) {
      patchLoan({ quote: next, metrics: { ...s.metrics, reviewReadyAt: s.metrics.reviewReadyAt ?? now() } })
      return
    }
    const list = quoteChanges(s.quote, next)
    if (!list.length) return
    patchLoan({ quote: next, changes: { reason, list }, ack: false, signedAt: undefined, submitError: undefined })
  }

  const runLoanLookup = async () => {
    patchLoan({ stage: 'lookup', replies: [] })
    const result = lookupLoan(readRecord(), scenario(), loan().granted)
    pushLoan({ from: 'assistant', type: 'lookup', task: 'loan', checks: LOAN_CHECKS, done: 0 })
    const msgId = loan().messages[loan().messages.length - 1].id
    await animateLookup(msgId, 'loan', LOAN_CHECKS, result.ok ? undefined : stopsAt(result))

    if (!result.ok) {
      patchLoan({ stage: 'stopped' })
      pushLoan({ from: 'assistant', type: 'stopped', stop: result })
      return
    }
    patchLoan({ lookup: result })
    showAmountOrRange()
  }

  /**
   * After the lookup, or a new amount. Out of range: the plan's range, and the participant decides what next. In range:
   * the result, then the one choice still missing (the term), as quick replies with none picked. Once a term is
   * picked the review card is out, and a new amount reprices it.
   */
  const showAmountOrRange = () => {
    const s = loan()
    if (!s.lookup || s.amount === undefined) return
    const status = amountStatus(s.amount, s.lookup)
    if (status !== 'ok') {
      patchLoan({ stage: 'range', replies: [] })
      pushLoan({ from: 'assistant', type: 'range', amount: s.amount, status })
      return
    }
    if (s.months !== undefined) {
      patchLoan({ stage: 'review' })
      requote('edit')
      return
    }
    const L = s.lookup
    patchLoan({ stage: 'term', replies: L.termsMonths.map((m): ReplyId => `term_${m}`) })
    pushLoan(
      { from: 'assistant', type: 'text', key: 'assist.loan.available', vars: { amount: usd(s.amount), min: usd(L.minAmount), max: usd(L.maxAmount) } },
      { from: 'assistant', type: 'text', key: 'assist.loan.ask_term' },
    )
  }

  /** The term the participant picked (tapped, or typed when echo is false): the review card, worked out for it */
  const pickTerm = (months: number, echo: boolean) => {
    const s = loan()
    if (s.stage !== 'term' || !s.lookup?.termsMonths.includes(months)) return
    if (echo) pushLoan({ from: 'user', key: 'assist.term', vars: { count: months / 12 } })
    patchLoan({ months, replies: [], stage: 'review' })
    touch('months')
    requote('edit')
    pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.review_intro' }, { from: 'assistant', type: 'review' })
  }

  const startLoan = async (amount: number) => {
    const s = loan()
    patchLoan({ amount, metrics: { ...s.metrics, askedAt: s.metrics.askedAt ?? now() } })
    touch('amount')
    const missing = permissionsNeeded(scenario()).filter((p) => !loan().granted.includes(p))
    if (missing.length) {
      patchLoan({ stage: 'permission', replies: [] })
      pushLoan({ from: 'assistant', type: 'permission', permission: missing[0] })
      return
    }
    await runLoanLookup()
  }

  const startWithdrawal = async () => {
    patchW({ stage: 'lookup', replies: [] })
    const result = lookupWithdrawal(readRecord())
    pushW({ from: 'assistant', type: 'lookup', task: 'withdrawal', checks: WITHDRAWAL_CHECKS, done: 0 })
    const w = get().withdrawal
    await animateLookup(w.messages[w.messages.length - 1].id, 'withdrawal', WITHDRAWAL_CHECKS)
    patchW({ stage: 'options', lookup: result })
    pushW({ from: 'assistant', type: 'text', key: 'assist.w.found' }, { from: 'assistant', type: 'w_options', onlyAvailable: false })
  }

  const loanText = async (text: string) => {
    const s = loan()
    const kind = classify(text)
    const amount = parseAmount(text)
    const months = parseTermMonths(text)

    if (kind === 'advice') return pushLoan({ from: 'assistant', type: 'text', key: 'assist.guard.advice' })
    if (kind === 'approval') return pushLoan({ from: 'assistant', type: 'text', key: 'assist.guard.approval' })
    if (kind === 'exception') return pushLoan({ from: 'assistant', type: 'text', key: 'assist.guard.exception' })

    if (s.stage === 'ask') {
      if (amount !== undefined) return startLoan(amount)
      if (kind === 'withdrawal') {
        patchLoan({ replies: ['go_withdrawal'] })
        return pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.switch_hint' })
      }
      return pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.ask_amount' })
    }
    // The participant naming a term themselves ("3 years") picks it, the same as tapping it
    if (months !== undefined && s.lookup?.termsMonths.includes(months)) {
      if (s.stage === 'term') return pickTerm(months, false)
      if (s.stage === 'review') {
        get().setMonths(months)
        return pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.term_set', vars: { count: months / 12 } })
      }
    }
    if (['review', 'range', 'term'].includes(s.stage) && amount !== undefined && s.lookup) {
      const r = get().setAmount(amount)
      if (r.ok && s.stage === 'review') pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.amount_set' })
      // On the review card nothing changes; say why. Before it, the range card has already said so.
      if (!r.ok && s.stage === 'review')
        pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.amount_out', vars: { min: usd(s.lookup.minAmount), max: usd(s.lookup.maxAmount), amount: usd(s.amount ?? 0) } })
      return
    }
    const fallback = s.stage === 'review' ? 'fallback_review' : s.stage === 'term' ? 'fallback_term' : 'fallback'
    return pushLoan({ from: 'assistant', type: 'text', key: `assist.loan.${fallback}` })
  }

  const withdrawalText = async (text: string) => {
    const w = get().withdrawal
    const kind = classify(text)
    if (kind === 'advice') return pushW({ from: 'assistant', type: 'text', key: 'assist.guard.advice_w' })
    if (kind === 'approval') return pushW({ from: 'assistant', type: 'text', key: 'assist.guard.approval' })
    if (kind === 'exception') return pushW({ from: 'assistant', type: 'text', key: 'assist.guard.exception' })
    if (w.stage === 'ask') {
      if (kind === 'loan') {
        patchW({ replies: ['go_loan'] })
        return pushW({ from: 'assistant', type: 'text', key: 'assist.w.switch_hint' })
      }
      return startWithdrawal()
    }
    return pushW({ from: 'assistant', type: 'text', key: w.stage === 'reason' ? 'assist.w.fallback_reason' : 'assist.w.fallback' })
  }

  return {
    task: 'loan',
    scenarioId: 'eligible',
    loan: freshLoan(),
    withdrawal: freshWithdrawal(),

    setTask: (task) => {
      set({ task })
      greet(task)
    },
    setScenario: (id) => {
      set({ scenarioId: id, loan: freshLoan(), withdrawal: freshWithdrawal() })
      greet(get().task)
    },

    send: async (raw) => {
      const text = raw.trim()
      if (!text) return
      if (get().task === 'loan') {
        pushLoan({ from: 'user', text })
        await loanText(text)
      } else {
        pushW({ from: 'user', text })
        await withdrawalText(text)
      }
    },

    reply: async (id) => {
      if (id === 'ask_5000') {
        pushLoan({ from: 'user', key: 'assist.reply.ask_5000' })
        patchLoan({ replies: [] })
        return startLoan(5_000)
      }
      if (id === 'ask_withdraw') {
        pushW({ from: 'user', key: 'assist.reply.ask_withdraw' })
        patchW({ replies: [] })
        return startWithdrawal()
      }
      if (id === 'go_withdrawal') {
        patchLoan({ replies: [] })
        return get().setTask('withdrawal')
      }
      if (id === 'go_loan') {
        patchW({ replies: [] })
        return get().setTask('loan')
      }
      if (id.startsWith('term_')) return pickTerm(Number(id.slice('term_'.length)), true)
      if (id.startsWith('reason_')) return get().chooseReason(id.slice('reason_'.length) as HardshipReason)
    },

    answerPermission: async (allow) => {
      const s = loan()
      if (s.stage !== 'permission') return
      const permission = permissionsNeeded(scenario()).find((p) => !s.granted.includes(p))
      if (!permission) return
      pushLoan({ from: 'user', key: allow ? 'assist.permission.said_allow' : 'assist.permission.said_deny' })
      if (!allow) {
        patchLoan({ stage: 'stopped' })
        pushLoan({ from: 'assistant', type: 'stopped', stop: { ok: false, reason: 'declined', permission } })
        return
      }
      patchLoan({ granted: [...s.granted, permission] })
      await runLoanLookup()
    },

    setAmount: (amount) => {
      const s = loan()
      if (!s.lookup || !['review', 'range', 'term'].includes(s.stage)) return { ok: false, status: 'below' }
      const status = amountStatus(amount, s.lookup)
      touch('amount')
      if (status !== 'ok') {
        // Before the review card, an out-of-range amount shows the plan's range; on the card the editor says why
        if (s.stage !== 'review') {
          patchLoan({ amount, stage: 'range', replies: [] })
          pushLoan({ from: 'assistant', type: 'range', amount, status })
        }
        return { ok: false, status }
      }
      if (amount === s.amount && s.stage !== 'range') return { ok: true }
      patchLoan({ amount })
      showAmountOrRange()
      return { ok: true }
    },

    chooseTerm: (months) => pickTerm(months, true),

    setMonths: (months) => {
      const s = loan()
      if (s.stage !== 'review' || !s.lookup?.termsMonths.includes(months) || months === s.months) return
      patchLoan({ months })
      touch('months')
      requote('edit')
    },

    setAck: (ack) => {
      if (loan().stage === 'review' && loan().quote) patchLoan({ ack, ...(ack ? { changes: undefined } : {}) })
    },

    sign: () => {
      if (loan().stage === 'review' && loan().quote) patchLoan({ signedAt: now() })
    },

    confirm: async () => {
      const s = loan()
      // One confirmation at a time: a second click while this one runs does nothing
      if (!canConfirm(s) || !s.quote || !s.lookup) return
      patchLoan({ stage: 'confirming', submitError: undefined })

      // Re-check the quote with the plan before anything is sent
      await wait(TIMING.latencyMs / 2)
      const rate = currentLoanRate(scenario(), 'confirm')
      if (rate !== s.quote.ratePct) {
        patchLoan({ stage: 'review' })
        requote('rate', rate)
        pushLoan({ from: 'assistant', type: 'text', key: 'assist.loan.quote_changed' })
        return
      }

      patchLoan({ stage: 'submitting' })
      const payload = { quote: s.quote, signedAt: s.signedAt, spousalConsent: s.lookup.spousalConsentRequired ? ('pending' as const) : ('not_required' as const) }
      let request: LoanRequest | null = null
      try {
        request = await submitLoanRequest(s.key, payload, scenario())
      } catch (e) {
        if (!(e instanceof RequestTimeout)) throw e
        // No answer: the request may exist. Look it up by its key before anything is sent again.
        patchLoan({ stage: 'checking' })
        request = await lookupRequest(s.key)
        if (!request) {
          patchLoan({ stage: 'review', submitError: 'not_found' })
          return
        }
      }
      patchLoan({ stage: 'receipt', request, metrics: { ...loan().metrics, submittedAt: now() } })
      pushLoan({ from: 'assistant', type: 'receipt' })
      const decision = await decideRequest(request, scenario())
      if (loan().request?.id === request.id) patchLoan({ decision })
    },

    resetLoan: () => {
      set({ loan: freshLoan() })
      greet('loan')
    },

    chooseWithdrawal: (kind) => {
      const w = get().withdrawal
      const choice = w.lookup?.choices.find((c) => c.kind === kind)
      if (!choice || !['options', 'reason', 'ready', 'blocked'].includes(w.stage)) return
      pushW({ from: 'user', key: `tx.withdrawal.kind_${kind}` })
      patchW({ selected: kind, reason: undefined, replies: [] })
      if (!choice.available) {
        patchW({ stage: 'blocked' })
        return pushW({ from: 'assistant', type: 'w_blocked', kind })
      }
      // The reason only when the plan needs one, as quick replies
      if (choice.needsReason) {
        patchW({ stage: 'reason', replies: (w.lookup?.reasons ?? []).map((r): ReplyId => `reason_${r}`) })
        return pushW({ from: 'assistant', type: 'text', key: 'assist.w.ask_reason' })
      }
      patchW({ stage: 'ready' })
      pushW({ from: 'assistant', type: 'w_ready' })
    },

    chooseReason: (reason) => {
      if (get().withdrawal.stage !== 'reason') return
      pushW({ from: 'user', key: `tx.withdrawal.reason_${reason}` })
      patchW({ reason, stage: 'ready', replies: [] })
      pushW({ from: 'assistant', type: 'w_ready' })
    },

    changeOption: () => {
      const w = get().withdrawal
      if (!w.lookup) return
      pushW({ from: 'user', key: 'assist.w.change_option' })
      patchW({ stage: 'options', selected: undefined, reason: undefined, replies: [] })
      pushW({ from: 'assistant', type: 'w_options', onlyAvailable: true })
    },

    resetWithdrawal: () => {
      set({ withdrawal: freshWithdrawal() })
      greet('withdrawal')
    },
  }
})

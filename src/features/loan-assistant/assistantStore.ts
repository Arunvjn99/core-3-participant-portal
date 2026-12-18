import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import type { HardshipReason } from '@/features/transactions/tx/txData'
import { scenarioFor, type ScenarioId } from './scenarios'
import {
  LOAN_CHECKS,
  amountStatus,
  currentLoanRate,
  feesTotal,
  loanFacts,
  lookupLoan,
  lookupWithdrawal,
  permissionsNeeded,
  termsOf,
  type InServiceKind,
  type LoanCheckId,
  type LoanFacts,
  type LoanLookup,
  type LoanStop,
  type ParticipantRecord,
  type Permission,
  type WithdrawalLookup,
} from './services/planService'
import { LOAN_PLAN, type LoanType } from './services/loanPlan'
import { quoteChanges, quoteLoan, type LoanQuote, type QuoteChange } from './services/quoteService'
import { RequestTimeout, TIMING, decideRequest, lookupRequest, submitLoanRequest, wait, type Decision, type LoanRequest } from './services/requestService'
import { classify, isYes, loanTopic, parseAmount, parseLoanType, parseTermMonths, parseTermReply, type LoanTopic } from './script'

/**
 * The assistant's state. A loan is a task the assistant works through in its own full-screen chat: it asks how much the
 * participant would like to borrow, then checks the plan's rules and the details on file, asks only for what's still
 * missing (the loan type, then the repayment term, offered as quick replies), and shows one review that stays editable. Nothing is sent
 * until the participant presses Confirm on that review; the draft and the conversation are kept in the browser so
 * they can leave and pick it up again.
 * It holds no plan rules and does no math of its own; it never picks or suggests an amount, type or term, never starts a
 * loan by itself, never submits without that press, and never approves one. Withdrawals are a scripted
 * conversation in the Withdrawal Assistant's own full-screen chat.
 */

export type Task = 'loan' | 'withdrawal'

export type ReplyId = 'ask_withdraw' | 'go_loan' | `reason_${HardshipReason}`

type Vars = Record<string, string | number>

/** The withdrawal conversation, as typed messages for Ask CORE AI to draw */
export type Msg =
  | { id: number; from: 'user'; text: string }
  | { id: number; from: 'user'; key: string; vars?: Vars }
  | { id: number; from: 'assistant'; type: 'text'; key: string; vars?: Vars }
  | { id: number; from: 'assistant'; type: 'lookup'; task: Task; checks: string[]; done: number; failedAt?: string }
  | { id: number; from: 'assistant'; type: 'w_options'; onlyAvailable: boolean }
  | { id: number; from: 'assistant'; type: 'w_blocked'; kind: InServiceKind }
  | { id: number; from: 'assistant'; type: 'w_ready' }

export type AssistantMsg = Extract<Msg, { from: 'assistant' }>

/**
 * idle: not opened yet · amount: asking how much · lookup: checking the plan · permission: paused for the
 * participant's OK to read a record · type: asking for the loan type · term: asking for the repayment term ·
 * review: the one review, editable ·
 * confirming, submitting, checking: after Confirm · receipt: sent · stopped: the checks found something the assistant
 * can't go past
 */
export type LoanStage = 'idle' | 'amount' | 'lookup' | 'permission' | 'type' | 'term' | 'review' | 'confirming' | 'submitting' | 'checking' | 'receipt' | 'stopped'

export type LoanStopInfo = LoanStop | { ok: false; reason: 'declined'; permission: Permission }

/** A card the assistant posts in the loan conversation; it is drawn from the loan's current state while it's the live one */
export type LoanCard = 'checks' | 'permission' | 'types' | 'terms' | 'review' | 'receipt' | 'stopped'

/**
 * One turn in the loan conversation: the assistant's words (with a card, for a step), or the participant's (typed, or
 * what a quick reply they tapped said). Variables are raw values; the workspace formats them by name.
 */
export type LoanEntry =
  | { id: number; from: 'assistant'; key: string; vars?: Vars; card?: LoanCard }
  | { id: number; from: 'user'; key: string; vars?: Vars }
  | { id: number; from: 'user'; text: string }

type NewEntry = LoanEntry extends infer E ? (E extends LoanEntry ? Omit<E, 'id'> : never) : never

export interface LoanState {
  stage: LoanStage
  /** The conversation so far */
  log: LoanEntry[]
  /** How many checks are back, and the one that stopped them or is waiting on the participant */
  checks: { done: number; failedAt?: LoanCheckId; pausedAt?: LoanCheckId }
  /** What the checks read, for the list to show beside each one */
  facts?: LoanFacts
  stop?: LoanStopInfo
  /** The amount (and type and term, if they gave them) the participant typed, waiting for the checks or the type */
  requested?: { amount: number; months?: number; type?: LoanType }
  /** The amount the participant chose, once it's within the plan */
  amount?: number
  /** The loan type the participant chose; it sets the terms on offer. Never set by the assistant. */
  loanType?: LoanType
  /** The term the participant chose; never set by the assistant */
  months?: number
  granted: Permission[]
  lookup?: LoanLookup
  /** The quote on the review */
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
  /** When the draft last changed, for "Saved at …" */
  savedAt?: number
  /** The participant has come back to a draft they left */
  resumed?: boolean
  metrics: {
    /** The assistant opened */
    startedAt?: number
    /** Every figure on the review had a value for the first time */
    reviewReadyAt?: number
    submittedAt?: number
    /** Choices the participant made (amount, type, term), each counted once */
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
  /** The conversation Ask CORE AI shows in its task mode */
  task: Task
  scenarioId: ScenarioId
  loan: LoanState
  withdrawal: WithdrawalState
  /** The loan assistant is on screen */
  workspaceOpen: boolean
  /** The withdrawal assistant is on screen */
  withdrawalOpen: boolean

  /** Shows a task's conversation in Ask CORE AI, greeting the participant the first time */
  setTask: (task: Task) => void
  setScenario: (id: ScenarioId) => void
  /** Text the participant typed in Ask CORE AI */
  send: (text: string) => Promise<void>
  reply: (id: ReplyId) => Promise<void>

  /** Opens the loan assistant: asks for the amount the first time, or picks up the draft where it was left */
  openLoan: () => Promise<void>
  /** Leaves the assistant; the draft stays */
  closeLoan: () => void
  /** Text the participant typed in the loan chat: an amount, a term, or a question. Never sends a request. */
  sendLoan: (text: string) => Promise<void>
  /** A loan type, tapped from the quick replies */
  chooseType: (type: LoanType) => void
  /** A repayment term, tapped from the quick replies */
  chooseTerm: (months: number) => void
  answerPermission: (allow: boolean) => Promise<void>
  /** A new amount on the review */
  setAmount: (amount: number) => { ok: true } | { ok: false; status: 'below' | 'above' }
  /** A new term on the review */
  setMonths: (months: number) => void
  /** A new loan type on the review; when the term doesn't fit it, the chat asks for one that does */
  setType: (type: LoanType) => void
  setAck: (ack: boolean) => void
  sign: () => void
  /** The review's Confirm & submit button, and only that, sends the request */
  confirm: () => Promise<void>
  /** Throws the draft away and, with the assistant open, starts again from the first question */
  resetLoan: () => Promise<void>

  chooseWithdrawal: (kind: InServiceKind) => void
  chooseReason: (reason: HardshipReason) => void
  /** From a blocked or chosen type, back to the types that are open */
  changeOption: () => void
  resetWithdrawal: () => void
  /** Opens the withdrawal assistant full screen, greeting the participant the first time */
  openWithdrawal: () => void
  /** Leaves the withdrawal assistant */
  closeWithdrawal: () => void
}

/* ───────────────────────── Wiring ───────────────────────── */

let readRecord: () => ParticipantRecord = () => {
  throw new Error('No participant record source: call setRecordSource first')
}

/** Where the participant's record comes from: the portal's stores in the app, a fixture in tests */
export function setRecordSource(fn: () => ParticipantRecord) {
  readRecord = fn
}

/** Where the open loan view goes when the participant picks the loan from the withdrawal conversation */
let onOpenLoanFromChat: () => void = () => {}
export function setOpenLoanFromChat(fn: () => void) {
  onOpenLoanFromChat = fn
}

let nextId = 1
const now = () => Date.now()
const newKey = () => `loan-${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const freshLoan = (): LoanState => ({ stage: 'idle', log: [], checks: { done: 0 }, granted: [], ack: false, key: newKey(), metrics: { fields: [] } })
const freshWithdrawal = (): WithdrawalState => ({ stage: 'ask', messages: [], replies: [] })

type NewMsg = Msg extends infer M ? (M extends Msg ? Omit<M, 'id'> : never) : never

export { LOAN_CHECKS }
const WITHDRAWAL_CHECKS = ['types', 'age', 'money']

/** Which check a stop surfaces at, so the list shows where it stopped */
const stopsAt = (stop: LoanStop): LoanCheckId => (stop.reason === 'not_available' ? (stop.why === 'max_loans' ? 'existing' : 'limit') : stop.reason === 'needs_permission' ? 'documents' : 'pay_schedule')

/** Stages where the assistant is working and the chat waits */
const BUSY_STAGES: LoanStage[] = ['idle', 'lookup', 'confirming', 'submitting', 'checking']
const IN_REVIEW: LoanStage[] = ['review', 'confirming', 'submitting', 'checking']

/** The newest entry with a card of this kind: the one that is live */
export const latestCard = (log: LoanEntry[], card: LoanCard) => log.findLast((e) => e.from === 'assistant' && e.card === card)?.id

/** The review can be confirmed: details reviewed as they stand, and any signature given */
export function canConfirm(s: LoanState): boolean {
  return s.stage === 'review' && !!s.quote && s.ack && (!s.lookup?.signatureRequired || !!s.signedAt)
}

/** There is something to come back to: anything the participant has said or chosen, or a request to follow */
export const hasLoanDraft = (s: LoanState) =>
  ['permission', 'type', 'term', 'review', 'receipt'].includes(s.stage) || (s.stage === 'amount' && s.log.some((e) => e.from === 'user'))

/** The chat is waiting on the assistant */
export const loanBusy = (s: LoanState) => BUSY_STAGES.includes(s.stage)

/** Seconds from opening the assistant to a complete review, once there is one */
export const secondsToReview = (s: LoanState) =>
  s.metrics.startedAt !== undefined && s.metrics.reviewReadyAt !== undefined ? (s.metrics.reviewReadyAt - s.metrics.startedAt) / 1000 : undefined

/* ───────────────────────── Saving the draft ───────────────────────── */

/** Browser storage when there is one (the app), memory when there isn't (tests) */
const memory = new Map<string, string>()
const safeStorage = (): StateStorage =>
  typeof localStorage !== 'undefined'
    ? localStorage
    : { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k) }

/** A saved draft comes back as it was left, except anything that was in flight, and the review needs a fresh tick */
function restoreLoan(saved: LoanState): LoanState {
  const base: LoanState = { ...freshLoan(), ...saved, ack: false, resumed: false, submitError: undefined }
  // Checks that were running: back to the amount, which they'll be asked for again
  if (base.stage === 'lookup')
    return { ...base, stage: 'amount', requested: undefined, checks: { done: 0 }, facts: undefined, log: base.log.filter((e) => !(e.from === 'assistant' && e.card === 'checks')) }
  // Mid-send when the page went away: the receipt if the request came back, otherwise the review again
  if (base.stage === 'confirming' || base.stage === 'submitting' || base.stage === 'checking') return { ...base, stage: base.request ? 'receipt' : 'review' }
  return base
}

export const useAssistant = create<AssistantStore>()(
  persist(
    (set, get) => {
      const loan = () => get().loan
      // Every change to the loan is a change to the saved draft
      const patchLoan = (p: Partial<LoanState>): void => {
        set((s) => ({ loan: { ...s.loan, ...p, savedAt: now() } }))
      }
      const patchW = (p: Partial<WithdrawalState>): void => {
        set((s) => ({ withdrawal: { ...s.withdrawal, ...p } }))
      }
      const pushW = (...msgs: NewMsg[]): void => {
        set((s) => ({ withdrawal: { ...s.withdrawal, messages: [...s.withdrawal.messages, ...msgs.map((m) => ({ ...m, id: nextId++ }) as Msg)] } }))
      }
      /** Adds turns to the loan conversation */
      const pushLog = (...entries: NewEntry[]): void => {
        const log = loan().log
        let id = log.at(-1)?.id ?? 0
        patchLoan({ log: [...log, ...entries.map((e) => ({ ...e, id: ++id }) as LoanEntry)] })
      }
      const say = (key: string, vars?: Vars, card?: LoanCard) => pushLog({ from: 'assistant', key, vars, card })
      const scenario = () => scenarioFor(get().scenarioId)
      const touch = (field: string) => {
        const m = loan().metrics
        if (!m.fields.includes(field)) patchLoan({ metrics: { ...m, fields: [...m.fields, field] } })
      }
      const years = (terms: number[]) => ({ ymin: Math.min(...terms) / 12, ymax: Math.max(...terms) / 12 })
      /** The longest term of each type, in years, for the type question */
      const typeYears = () => Object.fromEntries(LOAN_PLAN.types.map((t) => [t.id, t.maxMonths / 12]))

      /** Each run of the checks has a number, so a run that was started over stops quietly */
      let run = 0

      /** The first question: how much. Nothing is filled in. */
      const start = () => {
        patchLoan({ stage: 'amount', metrics: { ...loan().metrics, startedAt: now() } })
        say('assist.ws.say.ask_amount')
      }

      /** Reprices the review from the amount and term, and asks for a fresh review when anything changed */
      const requote = (reason: 'edit' | 'rate', ratePct?: number) => {
        const s = loan()
        if (!s.lookup || s.amount === undefined || s.months === undefined) return
        const next = quoteLoan({
          amount: s.amount,
          months: s.months,
          ratePct: ratePct ?? s.quote?.ratePct ?? s.lookup.ratePct,
          fees: feesTotal(s.lookup.fees),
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

      /** Every choice made and within the plan: the one review */
      const toReview = (amount: number, months: number) => {
        touch('amount')
        touch('months')
        patchLoan({ amount, months, stage: 'review', requested: undefined })
        requote('edit')
        say('assist.ws.say.review', undefined, 'review')
      }

      /** The type is set: asks for the term, unless they already gave one this type offers */
      const askTerm = (type: LoanType, months?: number) => {
        const s = loan()
        if (!s.lookup || s.amount === undefined) return
        const terms = termsOf(s.lookup, type)
        if (months !== undefined && terms.includes(months)) return toReview(s.amount, months)
        patchLoan({ stage: 'term', requested: undefined })
        if (months !== undefined) return say('assist.ws.say.term_not_offered', { type, months, ...years(terms) }, 'terms')
        say('assist.ws.say.ask_term', { type, ...years(terms) }, 'terms')
      }

      /**
       * An amount, checked against the plan: outside it, says why and asks again (never suggesting a different amount);
       * within it, asks only for what's missing, the loan type and then the term, unless they already gave them.
       */
      const takeAmount = (amount: number, months?: number, type?: LoanType) => {
        const s = loan()
        const L = s.lookup
        if (!L) return
        const status = amountStatus(amount, L)
        if (status !== 'ok') {
          patchLoan({ stage: 'amount', amount: undefined, requested: undefined })
          const key = status === 'below' ? 'assist.ws.say.amount_below' : L.outstanding > 0 ? 'assist.ws.say.amount_above' : 'assist.ws.say.amount_above_simple'
          return say(key, { amount, min: L.minAmount, max: L.maxAmount, limit: L.limit, owed: L.outstanding })
        }
        touch('amount')
        const kind = type ?? s.loanType
        if (!kind) {
          // Keep a term they gave for once the type is chosen
          patchLoan({ amount, stage: 'type', requested: months !== undefined ? { amount, months } : undefined })
          return say('assist.ws.say.ask_type', { amount, ...typeYears() }, 'types')
        }
        if (type) touch('type')
        patchLoan({ amount, loanType: kind })
        askTerm(kind, months)
      }

      /**
       * Checks the plan's rules and the details on file, one after another, from `from` on. Stops (does not guess) at
       * a check it can't get past, and pauses at a record it needs the participant's OK to read.
       */
      const runChecks = async (from = 0) => {
        const mine = ++run
        const rec = readRecord()
        const scen = scenario()
        if (from === 0) say('assist.ws.say.checking', undefined, 'checks')
        patchLoan({ stage: 'lookup', checks: { done: from }, facts: loanFacts(rec, scen), stop: undefined })
        const result = lookupLoan(rec, scen, loan().granted)
        const stopAt = result.ok ? undefined : stopsAt(result)
        const upTo = stopAt ? LOAN_CHECKS.indexOf(stopAt) : LOAN_CHECKS.length
        for (let i = from + 1; i <= upTo; i++) {
          await wait(TIMING.lookupStepMs)
          if (mine !== run) return
          patchLoan({ checks: { done: i } })
        }
        if (!result.ok) {
          await wait(TIMING.lookupStepMs)
          if (mine !== run) return
          if (result.reason === 'needs_permission') {
            patchLoan({ stage: 'permission', checks: { done: upTo, pausedAt: stopAt } })
            return say('assist.ws.say.permission', undefined, 'permission')
          }
          patchLoan({ stage: 'stopped', stop: result, checks: { done: upTo, failedAt: stopAt } })
          return say('assist.ws.say.stopped', undefined, 'stopped')
        }
        patchLoan({ lookup: result })
        const r = loan().requested
        if (r) takeAmount(r.amount, r.months, r.type)
      }

      /** The plan's answer to a question about its rules: from what the checks read, or the plan and record directly */
      const answer = (topic: LoanTopic) => {
        const s = loan()
        const f = s.facts ?? loanFacts(readRecord(), scenario())
        if (topic === 'rate') return say('assist.ws.reply.rate', { rate: s.quote?.ratePct ?? f.ratePct })
        if (topic === 'fees') {
          const fee = Object.fromEntries(f.fees.map((x) => [x.id, x.amount]))
          return say('assist.ws.reply.fees', { total: feesTotal(f.fees), ...fee })
        }
        if (topic === 'types' || (topic === 'terms' && !s.loanType)) return say('assist.ws.reply.types', typeYears())
        if (topic === 'terms') return say('assist.ws.reply.terms', { type: s.loanType!, ...years(termsOf(f, s.loanType)) })
        if (topic === 'pay') return say(f.payFrequency ? 'assist.ws.reply.pay' : 'assist.ws.reply.pay_none', f.payFrequency ? { pay: f.payFrequency } : undefined)
        return say(f.outstanding > 0 ? 'assist.ws.reply.limit' : 'assist.ws.reply.limit_simple', { min: f.minAmount, max: f.available, limit: f.limit, owed: f.outstanding, vested: f.vested })
      }

      /** An amount, type or term typed while the review is up: the review takes it, and needs a fresh tick */
      const editReview = (amount: number | undefined, months: number | undefined, type: LoanType | undefined) => {
        const s = loan()
        const L = s.lookup!
        const kind = type ?? s.loanType!
        const terms = termsOf(L, kind)
        if (amount !== undefined && amountStatus(amount, L) !== 'ok') return say('assist.ws.reply.amount_range', { min: L.minAmount, max: L.maxAmount })
        if (months !== undefined && !terms.includes(months)) return say('assist.ws.reply.term_range', { type: kind, ...years(terms) })
        const before = { quote: s.quote, type: s.loanType }
        if (amount !== undefined) get().setAmount(amount)
        if (kind !== s.loanType) {
          // A term they typed with the new type goes in first, so the type change doesn't ask for one
          if (months !== undefined) patchLoan({ months })
          get().setType(kind)
          if (loan().stage !== 'review') return
          requote('edit')
        } else if (months !== undefined) get().setMonths(months)
        if (loan().quote === before.quote && loan().loanType === before.type) return say('assist.ws.reply.same')
        say('assist.ws.reply.updated', undefined, 'review')
      }

      /** What to ask for next when a message didn't give it */
      const nudge = () => {
        const s = loan()
        if (s.stage === 'amount') return say('assist.ws.reply.need_amount')
        if (s.stage === 'type') return say('assist.ws.reply.need_type', typeYears(), 'types')
        if (s.stage === 'term' && s.lookup) return say('assist.ws.reply.need_term', { type: s.loanType!, ...years(termsOf(s.lookup, s.loanType)) }, 'terms')
        if (s.stage === 'permission') return say('assist.ws.reply.permission')
        if (s.stage === 'receipt') return say('assist.ws.reply.sent')
        if (s.stage === 'stopped') return say('assist.ws.reply.stopped')
        say('assist.ws.reply.fallback')
      }

      const decide = async (request: LoanRequest) => {
        const decision = await decideRequest(request, scenario())
        if (loan().request?.id === request.id) patchLoan({ decision })
      }

      const greetWithdrawal = () => {
        if (get().withdrawal.messages.length) return
        pushW(
          { from: 'assistant', type: 'text', key: 'assist.w.hello', vars: { name: readRecord().firstName } },
          { from: 'assistant', type: 'text', key: 'assist.w.ask' },
        )
        patchW({ replies: ['ask_withdraw'] })
      }

      const startWithdrawal = async () => {
        patchW({ stage: 'lookup', replies: [] })
        const result = lookupWithdrawal(readRecord())
        pushW({ from: 'assistant', type: 'lookup', task: 'withdrawal', checks: WITHDRAWAL_CHECKS, done: 0 })
        const msgId = get().withdrawal.messages.at(-1)!.id
        for (let i = 1; i <= WITHDRAWAL_CHECKS.length; i++) {
          await wait(TIMING.lookupStepMs)
          set((s) => ({ withdrawal: { ...s.withdrawal, messages: s.withdrawal.messages.map((m) => (m.id === msgId && 'type' in m && m.type === 'lookup' ? { ...m, done: i } : m)) } }))
        }
        patchW({ stage: 'options', lookup: result })
        pushW({ from: 'assistant', type: 'text', key: 'assist.w.found' }, { from: 'assistant', type: 'w_options', onlyAvailable: false })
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
        task: 'withdrawal',
        scenarioId: 'eligible',
        loan: freshLoan(),
        withdrawal: freshWithdrawal(),
        workspaceOpen: false,
        withdrawalOpen: false,

        setTask: (task) => {
          set({ task })
          if (task === 'withdrawal') greetWithdrawal()
        },
        setScenario: (id) => {
          run++
          set({ scenarioId: id, loan: freshLoan(), withdrawal: freshWithdrawal() })
          if (get().task === 'withdrawal') greetWithdrawal()
          if (get().workspaceOpen) start()
        },

        send: async (raw) => {
          const text = raw.trim()
          if (!text || get().task !== 'withdrawal') return
          pushW({ from: 'user', text })
          await withdrawalText(text)
        },

        reply: async (id) => {
          if (id === 'ask_withdraw') {
            pushW({ from: 'user', key: 'assist.reply.ask_withdraw' })
            patchW({ replies: [] })
            return startWithdrawal()
          }
          if (id === 'go_loan') {
            patchW({ replies: [] })
            return onOpenLoanFromChat()
          }
          if (id.startsWith('reason_')) return get().chooseReason(id.slice('reason_'.length) as HardshipReason)
        },

        openLoan: async () => {
          const s = loan()
          set({ workspaceOpen: true })
          if (s.stage === 'idle') return start()
          // Back to a draft: as it was left, with the review to tick again before it can be sent
          if (hasLoanDraft(s) && s.stage !== 'receipt') {
            const last = s.log.at(-1)
            const welcomed = last?.from === 'assistant' && last.key.startsWith('assist.ws.resumed')
            patchLoan({ resumed: true, ack: false })
            if (!welcomed) {
              const time = s.savedAt ?? now()
              if (s.stage === 'review') say('assist.ws.resumed_review', { time }, 'review')
              else if (s.stage === 'type') say('assist.ws.resumed_type', { time, amount: s.amount ?? 0 }, 'types')
              else if (s.stage === 'term') say('assist.ws.resumed_term', { time, amount: s.amount ?? 0, type: s.loanType ?? '' }, 'terms')
              else if (s.stage === 'permission') say('assist.ws.resumed_permission', { time }, 'permission')
              else say('assist.ws.resumed_amount', { time })
            }
          }
          // A request sent before the page went away: ask for its decision again
          if (s.stage === 'receipt' && s.request && !s.decision) await decide(s.request)
        },

        closeLoan: () => {
          set({ workspaceOpen: false })
          if (loan().resumed) set((s) => ({ loan: { ...s.loan, resumed: false } }))
        },

        sendLoan: async (raw) => {
          const text = raw.trim()
          const s = loan()
          if (!text || loanBusy(s)) return
          pushLog({ from: 'user', text })
          // What the assistant won't do comes first, whatever else the message says
          const kind = classify(text)
          if (kind === 'approval') return say('assist.guard.approval')
          if (kind === 'advice') return say('assist.ws.reply.advice')
          if (kind === 'exception') return say('assist.guard.exception')
          // A typed "yes" or "submit" never sends anything; only the review's button does
          if (s.stage === 'review' && isYes(text)) return say('assist.ws.reply.use_button')

          const amount = parseAmount(text)
          const months = parseTermMonths(text) ?? (s.stage === 'term' ? parseTermReply(text) : undefined)
          const type = parseLoanType(text)
          if (s.stage === 'amount' && amount !== undefined) {
            if (s.lookup) return takeAmount(amount, months, type)
            // The first amount: check the plan and what's on file before anything else
            patchLoan({ requested: { amount, months, type } })
            return runChecks()
          }
          if ((s.stage === 'type' || s.stage === 'term') && amount !== undefined) return takeAmount(amount, months ?? (s.stage === 'type' ? s.requested?.months : undefined), type)
          if ((s.stage === 'type' || s.stage === 'term') && type) {
            if (months !== undefined) patchLoan({ requested: { amount: s.amount!, months } })
            return get().chooseType(type)
          }
          if (s.stage === 'term' && months !== undefined) return get().chooseTerm(months)
          if (s.stage === 'review' && (amount !== undefined || months !== undefined || type !== undefined)) return editReview(amount, months, type)
          const topic = loanTopic(text)
          if (topic && !isYes(text)) return answer(topic)
          nudge()
        },

        chooseType: (type) => {
          const s = loan()
          if ((s.stage !== 'type' && s.stage !== 'term') || !s.lookup || s.amount === undefined) return
          // A tapped reply reads as the participant's own words; a typed one is already there
          const last = s.log.at(-1)
          if (!(last?.from === 'user' && 'text' in last)) pushLog({ from: 'user', key: 'assist.ws.user.type', vars: { kind: type } })
          touch('type')
          patchLoan({ loanType: type })
          askTerm(type, s.requested?.months)
        },

        chooseTerm: (months) => {
          const s = loan()
          if (s.stage !== 'term' || !s.lookup || s.amount === undefined || !s.loanType) return
          const last = s.log.at(-1)
          if (!(last?.from === 'user' && 'text' in last)) pushLog({ from: 'user', key: 'assist.ws.user.term', vars: { months } })
          const terms = termsOf(s.lookup, s.loanType)
          if (!terms.includes(months)) return say('assist.ws.reply.term_range', { type: s.loanType, ...years(terms) }, 'terms')
          toReview(s.amount, months)
        },

        answerPermission: async (allow) => {
          const s = loan()
          if (s.stage !== 'permission' || !s.checks.pausedAt) return
          const permission = permissionsNeeded(scenario()).find((p) => !s.granted.includes(p))
          if (!permission) return
          pushLog({ from: 'user', key: allow ? 'assist.ws.user.allow' : 'assist.ws.user.deny' })
          if (!allow) {
            patchLoan({ stage: 'stopped', stop: { ok: false, reason: 'declined', permission }, checks: { done: s.checks.done, failedAt: s.checks.pausedAt } })
            return say('assist.ws.say.stopped', undefined, 'stopped')
          }
          patchLoan({ granted: [...s.granted, permission] })
          say('assist.ws.say.allowed')
          await runChecks(s.checks.done)
        },

        setAmount: (amount) => {
          const s = loan()
          if (!s.lookup || s.stage !== 'review') return { ok: false, status: 'below' }
          const status = amountStatus(amount, s.lookup)
          if (status !== 'ok') return { ok: false, status }
          touch('amount')
          if (amount === s.amount) return { ok: true }
          patchLoan({ amount })
          requote('edit')
          return { ok: true }
        },

        setMonths: (months) => {
          const s = loan()
          if (s.stage !== 'review' || !s.lookup || !termsOf(s.lookup, s.loanType).includes(months) || months === s.months) return
          patchLoan({ months })
          touch('months')
          requote('edit')
        },

        setType: (type) => {
          const s = loan()
          if (s.stage !== 'review' || !s.lookup || type === s.loanType) return
          touch('type')
          const terms = termsOf(s.lookup, type)
          // The figures stay the same, but the request changed: it needs a fresh review and signature
          if (s.months !== undefined && terms.includes(s.months)) {
            patchLoan({ loanType: type, ack: false, signedAt: undefined, changes: { reason: 'edit', list: [] }, submitError: undefined })
            return
          }
          // The term doesn't fit the new type: ask for one that does, then a new review
          patchLoan({ loanType: type, months: undefined, quote: undefined, ack: false, signedAt: undefined, changes: undefined, submitError: undefined, stage: 'term' })
          say('assist.ws.say.type_changed', { type, ...years(terms) }, 'terms')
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
          if (!canConfirm(s) || !s.quote || !s.lookup || !s.loanType) return
          patchLoan({ stage: 'confirming', submitError: undefined, resumed: false })
          pushLog({ from: 'user', key: 'assist.ws.user.confirm' })

          // Re-check the quote with the plan before anything is sent
          await wait(TIMING.latencyMs / 2)
          const rate = currentLoanRate(scenario(), 'confirm')
          if (rate !== s.quote.ratePct) {
            patchLoan({ stage: 'review' })
            requote('rate', rate)
            return say('assist.ws.say.rate_changed', { rate, was: s.quote.ratePct }, 'review')
          }

          patchLoan({ stage: 'submitting' })
          const payload = { type: s.loanType!, quote: s.quote, signedAt: s.signedAt, spousalConsent: s.lookup.spousalConsentRequired ? ('pending' as const) : ('not_required' as const) }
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
              return say('assist.ws.say.not_found', undefined, 'review')
            }
          }
          patchLoan({ stage: 'receipt', request, metrics: { ...loan().metrics, submittedAt: now() } })
          say('assist.ws.say.receipt', undefined, 'receipt')
          await decide(request)
        },

        resetLoan: async () => {
          run++
          set({ loan: freshLoan() })
          if (get().workspaceOpen) start()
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
          greetWithdrawal()
        },

        openWithdrawal: () => {
          set({ task: 'withdrawal', withdrawalOpen: true, workspaceOpen: false })
        },

        closeWithdrawal: () => set({ withdrawalOpen: false }),
      }
    },
    {
      // The loan draft (and the demo scenario it was made under) is kept; the withdrawal conversation is not
      name: 'loan_assistant',
      version: 4,
      storage: createJSONStorage(safeStorage),
      partialize: (s) => ({ scenarioId: s.scenarioId, loan: s.loan }),
      // A draft saved by an earlier version of the assistant asked its questions in another order: start fresh
      migrate: () => ({}),
      merge: (saved, current) => {
        const p = (saved ?? {}) as Partial<Pick<AssistantStore, 'scenarioId' | 'loan'>>
        return { ...current, scenarioId: p.scenarioId ?? current.scenarioId, loan: p.loan ? restoreLoan(p.loan) : current.loan }
      },
    },
  ),
)

export { IN_REVIEW as LOAN_IN_REVIEW }

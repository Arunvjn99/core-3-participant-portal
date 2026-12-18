import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ParticipantRecord } from './services/planService'
import { TIMING, wait } from './services/requestService'
import { WITHDRAWAL_PLAN, wdQuote, wdTypes, type WdPayment, type WdQuote, type WdType, type WdTypeRule } from './services/withdrawalPlan'
import { classify, parseAmount } from './script'

/**
 * The Withdrawal Assistant's conversation, in the same shape as the Loan Assistant's. It checks the fictional plan's
 * withdrawal rules and what's on file, then asks only for what's the participant's to decide (the type, the amount and
 * how to be paid), offered as quick replies. One estimate follows, editable, with the taxes, fees, what they'd receive
 * and the forms to sign. Nothing is sent until they tick the box and press Confirm on it; the assistant never says
 * whether to withdraw, never picks anything for them, and never approves a request.
 */

/** welcome: not started · lookup: checking · type, amount, payment: asking · review: the estimate · submitting · receipt */
export type WdStage = 'welcome' | 'lookup' | 'type' | 'amount' | 'payment' | 'review' | 'submitting' | 'receipt'

/** A card the assistant posts with its words; it's drawn from the current state while it's the live one */
export type WdCard = 'checks' | 'types' | 'amounts' | 'payments' | 'review' | 'receipt'

type Vars = Record<string, string | number>

export type WdEntry =
  | { id: number; from: 'assistant'; key: string; vars?: Vars; card?: WdCard }
  | { id: number; from: 'user'; key: string; vars?: Vars }
  | { id: number; from: 'user'; text: string }

type NewEntry = WdEntry extends infer E ? (E extends WdEntry ? Omit<E, 'id'> : never) : never

/** The order the assistant checks things in */
export const WD_CHECKS = ['types', 'employment', 'balance', 'taxes', 'fees', 'payout', 'documents'] as const
export type WdCheck = (typeof WD_CHECKS)[number]

export interface WdLookup {
  age: number
  employed: boolean
  balance: number
  vested: number
  types: WdTypeRule[]
  payout: { bankName: string; last4: string }
  address: string
}

export interface WdState {
  stage: WdStage
  log: WdEntry[]
  checksDone: number
  lookup?: WdLookup
  type?: WdType
  amount?: number
  /** The participant asked for everything the type allows */
  entire?: boolean
  payment?: WdPayment
  ack: boolean
  request?: { ref: string; submittedAt: number; type: WdType; quote: WdQuote; payment: WdPayment }
}

interface WdStore {
  wd: WdState
  /** The welcome: the greeting, once */
  greet: () => void
  /** "What can I withdraw?": checks the plan. `echo` puts the participant's tap in the conversation. */
  begin: (echo?: boolean) => Promise<void>
  chooseType: (type: WdType) => void
  chooseAmount: (amount: number | 'entire') => void
  choosePayment: (payment: WdPayment) => void
  /** Text the participant typed: a type, an amount, a payment or a question. Never sends a request. */
  send: (text: string) => Promise<void>
  /** Edits on the estimate */
  setType: (type: WdType) => void
  setAmount: (amount: number) => boolean
  setPayment: (payment: WdPayment) => void
  setAck: (ack: boolean) => void
  /** The estimate's Confirm & Submit button, and only that, sends the request */
  confirm: () => Promise<void>
  reset: () => void
}

let readRecord: () => ParticipantRecord = () => {
  throw new Error('No participant record source: call setWdRecordSource first')
}
export function setWdRecordSource(fn: () => ParticipantRecord) {
  readRecord = fn
}

let nextId = 1
let sent = 0
const fresh = (): WdState => ({ stage: 'welcome', log: [], checksDone: 0, ack: false })

/** What a type allows, when it's open */
export const typeRule = (s: WdState, type?: WdType) => s.lookup?.types.find((x) => x.id === type)

/** The newest card of a kind in the log */
export const latestWdCard = (log: WdEntry[], card: WdCard) => log.findLast((e) => e.from === 'assistant' && e.card === card)?.id

/** The estimate as it stands */
export function wdQuoteOf(s: WdState): WdQuote | undefined {
  if (s.amount === undefined || !s.payment) return undefined
  return wdQuote(s.amount, s.payment)
}

export const wdBusy = (s: WdState) => s.stage === 'lookup' || s.stage === 'submitting'
export const wdCanConfirm = (s: WdState) => s.stage === 'review' && s.ack && !!wdQuoteOf(s)

const TYPE_WORDS: [WdType, RegExp][] = [
  ['hardship', /hardship|dificultad/i],
  ['in_service', /in[\s-]?service|en servicio|working|trabajando/i],
  ['rmd', /\brmd\b|required minimum|m[ií]nima requerida/i],
  ['separation', /separation|left|leave|separaci[oó]n/i],
  ['permissible', /permissible|permitido/i],
  ['force_out', /force[\s-]?out|forzos/i],
  ['qbad', /birth|adoption|qbad|nacimiento|adopci[oó]n/i],
]

export const useWithdrawal = create<WdStore>()(
  persist(
    (set, get) => {
      const wd = () => get().wd
      const patch = (p: Partial<WdState>) => set((s) => ({ wd: { ...s.wd, ...p } }))
      const push = (...entries: NewEntry[]): void => {
        set((s) => ({ wd: { ...s.wd, log: [...s.wd.log, ...entries.map((e) => ({ ...e, id: nextId++ }) as WdEntry)] } }))
      }
      const say = (key: string, vars?: Vars, card?: WdCard): void => push({ from: 'assistant', key, vars, card })
      let run = 0

      const askAmount = () => {
        const rule = typeRule(wd(), wd().type)
        if (!rule) return
        patch({ stage: 'amount' })
        say('assist.wd.say.ask_amount', { type: rule.id, min: WITHDRAWAL_PLAN.minAmount, max: rule.max }, 'amounts')
      }
      const askPayment = () => {
        patch({ stage: 'payment' })
        say('assist.wd.say.ask_payment', { fee: WITHDRAWAL_PLAN.paymentFee.eft }, 'payments')
      }
      const toReview = () => {
        patch({ stage: 'review', ack: false })
        say('assist.wd.say.review', undefined, 'review')
      }
      /** After any choice, the next thing still missing */
      const next = () => {
        const s = wd()
        if (!s.type) return
        if (s.amount === undefined) return askAmount()
        if (!s.payment) return askPayment()
        toReview()
      }

      /** An amount for the chosen type: within the plan, or a reply saying why not */
      const takeAmount = (n: number, entire = false) => {
        const rule = typeRule(wd(), wd().type)
        if (!rule) return
        if (n < WITHDRAWAL_PLAN.minAmount || n > rule.max) return say('assist.wd.say.amount_range', { min: WITHDRAWAL_PLAN.minAmount, max: rule.max })
        patch({ amount: n, entire })
        next()
      }

      return {
        wd: fresh(),

        greet: () => {
          if (wd().log.length) return
          say('assist.wd.say.hello', { name: readRecord().firstName })
        },

        begin: async (echo = true) => {
          if (wd().stage !== 'welcome') return
          const my = ++run
          if (echo) push({ from: 'user', key: 'assist.wd.reply.begin' })
          const r = readRecord()
          const lookup: WdLookup = {
            age: r.age,
            employed: true,
            balance: WITHDRAWAL_PLAN.balance,
            vested: WITHDRAWAL_PLAN.vested,
            types: wdTypes(r.age, true),
            payout: { ...r.payout },
            address: r.address ?? '',
          }
          patch({ stage: 'lookup', checksDone: 0, lookup })
          say('assist.wd.say.checking', undefined, 'checks')
          for (let i = 1; i <= WD_CHECKS.length; i++) {
            await wait(TIMING.lookupStepMs)
            if (my !== run) return
            patch({ checksDone: i })
          }
          patch({ stage: 'type' })
          const open = lookup.types.filter((x) => x.open).length
          say('assist.wd.say.found', { open, total: lookup.types.length }, 'types')
        },

        chooseType: (type) => {
          const s = wd()
          const rule = typeRule(s, type)
          if (!rule || s.stage !== 'type') return
          push({ from: 'user', key: `assist.wd.type.${type}` })
          if (!rule.open) return say(`assist.wd.say.closed_${rule.closed}`, { type, age: s.lookup?.age ?? 0, rmd: WITHDRAWAL_PLAN.rmdAge }, 'types')
          patch({ type })
          next()
        },

        chooseAmount: (amount) => {
          const s = wd()
          const rule = typeRule(s, s.type)
          if (s.stage !== 'amount' || !rule) return
          if (amount === 'entire') {
            push({ from: 'user', key: 'assist.wd.reply.entire', vars: { amount: rule.max } })
            return takeAmount(rule.max, true)
          }
          push({ from: 'user', key: 'assist.wd.reply.amount', vars: { amount } })
          takeAmount(amount)
        },

        choosePayment: (payment) => {
          if (wd().stage !== 'payment') return
          push({ from: 'user', key: `assist.wd.reply.pay_${payment}` })
          patch({ payment })
          next()
        },

        send: async (raw) => {
          const text = raw.trim()
          const s = wd()
          if (!text || wdBusy(s)) return
          push({ from: 'user', text })
          const kind = classify(text)
          if (kind === 'advice') return say('assist.guard.advice_w')
          if (kind === 'approval') return say('assist.guard.approval')
          if (kind === 'exception') return say('assist.guard.exception')
          if (s.stage === 'welcome') return get().begin(false)
          if (s.stage === 'type') {
            const hit = TYPE_WORDS.find(([, re]) => re.test(text))
            if (hit) {
              set((x) => ({ wd: { ...x.wd, log: x.wd.log.slice(0, -1) } }))
              return get().chooseType(hit[0])
            }
            return say('assist.wd.say.fallback_type')
          }
          if (s.stage === 'amount') {
            if (/entire|all of it|everything|whole|todo|completo/i.test(text)) {
              const rule = typeRule(s, s.type)
              return rule ? takeAmount(rule.max, true) : undefined
            }
            const n = parseAmount(text)
            if (n !== undefined) return takeAmount(n)
            return say('assist.wd.say.fallback_amount')
          }
          if (s.stage === 'payment') {
            if (/\beft\b|bank|direct|deposit|transfer|banco|dep[oó]sito/i.test(text)) {
              patch({ payment: 'eft' })
              return next()
            }
            if (/check|cheque|mail|correo/i.test(text)) {
              patch({ payment: 'check' })
              return next()
            }
            return say('assist.wd.say.fallback_payment')
          }
          if (s.stage === 'review') return say('assist.wd.say.fallback_review')
          if (s.stage === 'receipt') return say('assist.wd.say.fallback_receipt')
        },

        setType: (type) => {
          const s = wd()
          const rule = typeRule(s, type)
          if (s.stage !== 'review' || !rule?.open) return
          // A smaller limit (a birth or adoption distribution) brings an amount above it back in range
          const amount = s.amount === undefined ? undefined : s.entire ? rule.max : Math.min(s.amount, rule.max)
          patch({ type, amount, ack: false })
        },
        setAmount: (amount) => {
          const s = wd()
          const rule = typeRule(s, s.type)
          if (s.stage !== 'review' || !rule || amount < WITHDRAWAL_PLAN.minAmount || amount > rule.max) return false
          patch({ amount, entire: amount === rule.max, ack: false })
          return true
        },
        setPayment: (payment) => {
          if (wd().stage !== 'review') return
          patch({ payment, ack: false })
        },
        setAck: (ack) => {
          if (wd().stage === 'review') patch({ ack })
        },

        confirm: async () => {
          const s = wd()
          const quote = wdQuoteOf(s)
          if (!wdCanConfirm(s) || !quote || !s.type || !s.payment) return
          patch({ stage: 'submitting' })
          await wait(TIMING.latencyMs)
          sent += 1
          const request = { ref: `DEMO-WD-${1000 + sent}`, submittedAt: Date.now(), type: s.type, quote, payment: s.payment }
          patch({ stage: 'receipt', request })
          say('assist.wd.say.submitted', undefined, 'receipt')
        },

        reset: () => {
          run++
          set({ wd: fresh() })
          get().greet()
        },
      }
    },
    {
      // The conversation is kept so the participant can leave and pick it up; a check or a send in flight starts over
      name: 'withdrawal_assistant',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ wd: s.wd }),
      merge: (saved, current) => {
        const p = (saved ?? {}) as Partial<Pick<WdStore, 'wd'>>
        if (!p.wd) return current
        if (p.wd.stage === 'lookup') return { ...current, wd: fresh() }
        const wd = p.wd.stage === 'submitting' ? { ...p.wd, stage: 'review' as const, ack: false } : p.wd
        nextId = Math.max(nextId, ...wd.log.map((e) => e.id + 1))
        return { ...current, wd }
      },
    },
  ),
)

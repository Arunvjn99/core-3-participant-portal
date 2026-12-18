/**
 * Loan and withdrawal assistant: services and scripted flows, with fictional fixtures only. The screens (the choice
 * window, the chat, keyboard and focus) are checked in the browser.
 * Run: npx vitest run src/features/loan-assistant
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { LOAN_CHECKS, canConfirm, hasLoanDraft, secondsToReview, setRecordSource, useAssistant, type LoanStage, type LoanState, type Msg } from '../assistantStore'
import { openLoanChoice, useLoanChoice } from '../loanChoice'
import type { ScenarioId } from '../scenarios'
import { scenarioFor } from '../scenarios'
import { LOAN_PLAN, planLoanLimit, type LoanType } from '../services/loanPlan'
import { lookupLoan, lookupWithdrawal, termsOf, type ParticipantRecord } from '../services/planService'
import { quoteChanges, quoteLoan } from '../services/quoteService'
import { allRequests, lookupRequest, resetRequests, setTiming, submitLoanRequest } from '../services/requestService'
import { classify, isYes, parseAmount, parseLoanType, parseTermMonths } from '../script'

/** A fictional participant in the fictional 401(k) plan: the figures on the plan's loan request page */
const RECORD: ParticipantRecord = {
  firstName: 'Alex',
  fullName: 'Alex Morgan',
  payFrequency: 'monthly',
  age: 38,
  balance: 87_166,
  vested: 79_150,
  loanLimit: 39_575,
  loanAvailable: 39_575,
  openLoans: 0,
  outstanding: 0,
  payout: { bankName: 'Bank of America', last4: '876' },
  withdrawalMax: { hardship: 140_900, rollover_aftertax: 38_500, age_59: 234_200 },
}

let record: ParticipantRecord = RECORD
setRecordSource(() => record)

const st = () => useAssistant.getState()
const loan = () => st().loan
const cards = (msgs: Msg[]) => msgs.filter((m) => 'type' in m && m.type !== 'text').map((m) => ('type' in m ? m.type : ''))
const texts = (msgs: Msg[]) => msgs.flatMap((m) => ('key' in m ? [m.key] : []))

/** Collects every loan stage the store passes through */
function watchStages() {
  const seen: LoanStage[] = []
  const unsub = useAssistant.subscribe((s, prev) => {
    if (s.loan.stage !== prev.loan.stage) seen.push(s.loan.stage)
  })
  return { seen, unsub }
}

/** The conversation as who said what: the key (or typed text), and the card for a step */
const turns = () => loan().log.map((e) => (e.from === 'user' ? `you: ${'text' in e ? e.text : e.key}` : `ai: ${e.key}${e.card ? ` [${e.card}]` : ''}`))

/** Nothing chosen yet for these: not filled in, not guessed */
const blank = (...keys: (keyof LoanState)[]) => keys.every((k) => loan()[k] === undefined)

/** A level payment, the textbook way, to check the quote service against */
const payment = (principal: number, months: number, ratePct: number) => {
  const r = ratePct / 100 / 12
  return Math.round(((principal * r) / (1 - Math.pow(1 + r, -months))) * 100) / 100
}

/** "Use the Loan Assistant": the chat opens on its first question */
async function open(id: ScenarioId) {
  st().closeLoan()
  st().setScenario(id)
  await st().openLoan()
}

/** Open, type an amount, tap a type and a term: the review */
async function toReview(id: ScenarioId, amount = '$5,000', type: LoanType = 'home', months = 36) {
  await open(id)
  await st().sendLoan(amount)
  st().chooseType(type)
  st().chooseTerm(months)
  expect(loan().stage).toBe('review')
}

/** What the plan needs before Confirm works: the review ticked and the promissory note signed */
function ready() {
  st().sign()
  st().setAck(true)
}

beforeEach(() => {
  setTiming({ latencyMs: 1, timeoutMs: 25, decisionMs: 1, lookupStepMs: 0 })
  resetRequests()
  record = RECORD
  useLoanChoice.getState().hide()
})

describe('the fictional plan', () => {
  it('has the loan request page\'s figures: half the vested balance, $300 up, 8%, three types and $10 in fees', () => {
    expect(planLoanLimit(LOAN_PLAN.vested, 0)).toEqual({ limit: 39_575, available: 39_575 })
    expect(planLoanLimit(120_000, 5_000)).toEqual({ limit: 50_000, available: 45_000 })
    const L = lookupLoan(RECORD, scenarioFor('eligible'), [])
    if (!L.ok) throw new Error('expected a lookup')
    expect(L).toMatchObject({ minAmount: 300, maxAmount: 39_575, ratePct: 8, processingDays: 10, signatureRequired: true, payout: { bankName: 'Bank of America', last4: '876' } })
    expect(L.types.map((t) => [t.id, Math.max(...t.termsMonths) / 12])).toEqual([
      ['personal', 5],
      ['home', 15],
      ['educational', 10],
    ])
    expect(termsOf(L, 'personal')).toEqual([12, 24, 36, 48, 60])
    expect(L.fees.map((f) => [f.id, f.amount])).toEqual([
      ['transaction', 4],
      ['tpa', 2],
      ['eft', 2],
      ['redemption', 2],
    ])
  })

  it('works out the same monthly payment as the plan\'s amortization schedule', () => {
    // The plan's schedule: $5,000 at 8% over 36 months is $156.68 a month
    expect(quoteLoan({ amount: 5_000, months: 36, ratePct: 8, fees: 0, payFrequency: 'monthly' }).perPaycheck).toBe(156.68)
    // The fees are added to the loan, so they're repaid with it
    const q = quoteLoan({ amount: 5_000, months: 36, ratePct: 8, fees: 10, payFrequency: 'monthly' })
    expect(q).toMatchObject({ gross: 5_010, payments: 36, perPaycheck: payment(5_010, 36, 8) })
  })
})

describe('choosing how to continue', () => {
  it('"Take a Loan" only asks: opening and closing the choice creates nothing and starts nothing', () => {
    st().closeLoan()
    st().setScenario('eligible')
    openLoanChoice()
    expect(useLoanChoice.getState().open).toBe(true)
    useLoanChoice.getState().hide()
    expect(useLoanChoice.getState().open).toBe(false)
    expect(st().workspaceOpen).toBe(false)
    expect(loan().stage).toBe('idle')
    expect(loan().log).toEqual([])
    expect(allRequests()).toHaveLength(0)
  })

  it('"Use the Loan Assistant" opens the chat on its question, with nothing filled in and nothing said for the participant', async () => {
    await open('eligible')
    expect(st().workspaceOpen).toBe(true)
    expect(turns()).toEqual(['ai: assist.ws.say.ask_amount'])
    expect(loan().stage).toBe('amount')
    expect(blank('amount', 'loanType', 'months', 'quote')).toBe(true)
    expect(loan().log.some((e) => e.from === 'user')).toBe(false)
    expect(allRequests()).toHaveLength(0)
  })
})

describe('the loan chat', () => {
  it('checks the plan once an amount is given, asks only for the type and the term, then shows one review', async () => {
    await open('eligible')
    const { seen, unsub } = watchStages()
    await st().sendLoan('$5,000')
    unsub()
    // Checks run after the amount, not before
    expect(seen).toEqual(['lookup', 'type'])
    expect(loan().checks).toEqual({ done: LOAN_CHECKS.length })
    // Details on file are reused, not asked for
    expect(loan().facts).toMatchObject({
      planName: 'LendGuard Employees Savings and Retirement 401(k) Plan',
      planId: '124542',
      balance: 87_166,
      vested: 79_150,
      available: 39_575,
      openLoans: 0,
      payFrequency: 'monthly',
      payout: { bankName: 'Bank of America', last4: '876' },
    })
    // The type is asked for first, as quick replies, none picked
    expect(loan()).toMatchObject({ stage: 'type', amount: 5_000 })
    expect(blank('loanType', 'months', 'quote')).toBe(true)
    expect(turns()).toEqual(['ai: assist.ws.say.ask_amount', 'you: $5,000', 'ai: assist.ws.say.checking [checks]', 'ai: assist.ws.say.ask_type [types]'])
    expect(loan().log.at(-1)).toMatchObject({ vars: { amount: 5_000, personal: 5, home: 15, educational: 10 } })

    // Then the terms that type allows
    st().chooseType('home')
    expect(loan()).toMatchObject({ stage: 'term', loanType: 'home' })
    expect(blank('months', 'quote')).toBe(true)
    expect(turns().slice(-2)).toEqual(['you: assist.ws.user.type', 'ai: assist.ws.say.ask_term [terms]'])
    expect(loan().log.at(-1)).toMatchObject({ vars: { type: 'home', ymin: 1, ymax: 15 } })

    st().chooseTerm(36)
    const q = loan().quote!
    expect(turns().slice(-2)).toEqual(['you: assist.ws.user.term', 'ai: assist.ws.say.review [review]'])
    expect(q).toMatchObject({ amount: 5_000, fees: 10, gross: 5_010, payments: 36, ratePct: 8, perPaycheck: payment(5_010, 36, 8) })
    expect(loan().metrics.fields).toEqual(['amount', 'type', 'months'])
    expect(secondsToReview(loan())).toBeGreaterThanOrEqual(0)
    expect(allRequests()).toHaveLength(0)
  })

  it('goes straight to the review when the first message has an amount, a type and a term the type offers', async () => {
    await open('eligible')
    await st().sendLoan('Can I borrow 5000 for a home loan over 10 years?')
    expect(loan()).toMatchObject({ stage: 'review', amount: 5_000, loanType: 'home', months: 120, ack: false })
    expect(allRequests()).toHaveLength(0)
  })

  it('keeps a term given with the amount for once the type is chosen', async () => {
    await open('eligible')
    await st().sendLoan('5000 over 3 years')
    expect(loan().stage).toBe('type')
    st().chooseType('personal')
    expect(loan()).toMatchObject({ stage: 'review', loanType: 'personal', months: 36 })
  })

  it('takes a typed type and term, and says which terms the type offers when it isn\'t one', async () => {
    await open('eligible')
    await st().sendLoan('6000')
    await st().sendLoan('personal please')
    expect(loan()).toMatchObject({ stage: 'term', loanType: 'personal' })
    await st().sendLoan('7 years')
    expect(loan().stage).toBe('term')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.term_range [terms]')
    expect(loan().log.at(-1)).toMatchObject({ vars: { type: 'personal', ymin: 1, ymax: 5 } })
    await st().sendLoan('2')
    expect(loan()).toMatchObject({ stage: 'review', amount: 6_000, months: 24 })
    // The typed words stand for themselves: no second bubble for the same answer
    expect(turns().filter((x) => x.startsWith('you:'))).toEqual(['you: 6000', 'you: personal please', 'you: 7 years', 'you: 2'])
  })

  it('explains an amount outside the plan and asks again, never suggesting a different amount', async () => {
    await open('eligible')
    await st().sendLoan('$40,000')
    expect(loan()).toMatchObject({ stage: 'amount', amount: undefined })
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.say.amount_above_simple', vars: { amount: 40_000, max: 39_575 } })
    await st().sendLoan('$200')
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.say.amount_below', vars: { amount: 200, min: 300 } })
    // The checks ran once; the next amount is checked against what they found
    expect(turns().filter((x) => x.includes('[checks]'))).toHaveLength(1)
    await st().sendLoan('$300')
    expect(loan()).toMatchObject({ stage: 'type', amount: 300 })
  })

  it('names what is owed when open loans lower the limit', async () => {
    record = { ...RECORD, openLoans: 1, outstanding: 5_000, loanAvailable: 34_575 }
    await open('eligible')
    await st().sendLoan('$35,000')
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.say.amount_above', vars: { max: 34_575, limit: 39_575, owed: 5_000 } })
  })

  it('asks again when the message has no amount, and answers rule questions from the plan', async () => {
    await open('eligible')
    await st().sendLoan('hello')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.need_amount')
    await st().sendLoan("what's the interest rate?")
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.reply.rate', vars: { rate: 8 } })
    await st().sendLoan('How much can I borrow?')
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.reply.limit_simple', vars: { min: 300, max: 39_575, vested: 79_150 } })
    await st().sendLoan('what are the fees?')
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.reply.fees', vars: { total: 10, transaction: 4, tpa: 2, eft: 2, redemption: 2 } })
    await st().sendLoan('what types of loans are there?')
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.reply.types', vars: { personal: 5, home: 15, educational: 10 } })
    expect(loan().stage).toBe('amount')
    expect(loan().amount).toBeUndefined()
  })

  it('asks again for the type when the reply doesn\'t name one', async () => {
    await open('eligible')
    await st().sendLoan('$5,000')
    await st().sendLoan('hmm')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.need_type [types]')
    expect(loan().stage).toBe('type')
  })

  it('never recommends an amount, a type or a term, and never approves', async () => {
    await open('eligible')
    await st().sendLoan('How much should I borrow?')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.advice')
    await st().sendLoan('$5,000')
    await st().sendLoan('which type is best for me?')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.advice')
    expect(loan().stage).toBe('type')
    st().chooseType('home')
    await st().sendLoan('which term should I pick?')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.advice')
    expect(loan().stage).toBe('term')
    expect(blank('months')).toBe(true)
    await st().sendLoan('can you approve it today?')
    expect(turns().at(-1)).toBe('ai: assist.guard.approval')
  })
})

describe('confirmation', () => {
  it('a typed "yes" or "submit" sends nothing; only the review\'s Confirm button does', async () => {
    await toReview('eligible')
    ready()
    for (const text of ['yes', 'Yes, submit it', 'submit my loan request', 'sí, envíalo']) {
      await st().sendLoan(text)
      expect(turns().at(-1)).toBe('ai: assist.ws.reply.use_button')
    }
    expect(loan().stage).toBe('review')
    expect(allRequests()).toHaveLength(0)

    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(allRequests()[0].payload).toMatchObject({ type: 'home', quote: { amount: 5_000, gross: 5_010, months: 36 } })
    expect(loan().stage).toBe('receipt')
    expect(turns().slice(-2)).toEqual(['you: assist.ws.user.confirm', 'ai: assist.ws.say.receipt [receipt]'])
    // Submitted, not approved: the decision service says "in review" here
    expect(loan().request?.status).toBe('submitted')
    expect(loan().decision).toBe('in_review')
  })

  it('needs the review ticked and the promissory note signed before Confirm does anything', async () => {
    await toReview('eligible')
    expect(canConfirm(loan())).toBe(false)
    st().setAck(true)
    expect(canConfirm(loan())).toBe(false)
    await st().confirm()
    expect(allRequests()).toHaveLength(0)
    st().sign()
    expect(canConfirm(loan())).toBe(true)
  })

  it('shows Approved only when the decision service returns it', async () => {
    await toReview('approved', '$5,000', 'personal', 12)
    ready()
    await st().confirm()
    expect(loan().decision).toBe('approved')
  })
})

describe('editing the review', () => {
  it('any edit refreshes the estimate and needs a new review and signature', async () => {
    await toReview('eligible')
    const first = loan().quote!
    ready()
    expect(st().setAmount(90_000)).toEqual({ ok: false, status: 'above' })
    expect(loan()).toMatchObject({ amount: 5_000, ack: true })

    st().setMonths(24)
    expect(loan().ack).toBe(false)
    expect(loan().signedAt).toBeUndefined()
    expect(loan().changes).toMatchObject({ reason: 'edit' })
    expect(loan().quote!.perPaycheck).toBeGreaterThan(first.perPaycheck)
    expect(canConfirm(loan())).toBe(false)

    ready()
    st().setAmount(6_000)
    expect(loan()).toMatchObject({ ack: false, months: 24 })
    expect(loan().quote).toMatchObject({ amount: 6_000, gross: 6_010 })
  })

  it('a new type that allows the term keeps it, and needs a new review and signature', async () => {
    await toReview('eligible', '$5,000', 'home', 36)
    ready()
    st().setType('personal')
    expect(loan()).toMatchObject({ stage: 'review', loanType: 'personal', months: 36, ack: false })
    expect(loan().signedAt).toBeUndefined()
  })

  it('a new type that doesn\'t allow the term asks for one, then shows a new review', async () => {
    await toReview('eligible', '$5,000', 'home', 120)
    st().setType('personal')
    expect(loan()).toMatchObject({ stage: 'term', loanType: 'personal' })
    expect(blank('months', 'quote')).toBe(true)
    expect(turns().at(-1)).toBe('ai: assist.ws.say.type_changed [terms]')
    st().chooseTerm(48)
    expect(loan()).toMatchObject({ stage: 'review', months: 48 })
  })

  it('takes a typed amount, type or term on the review, inside the plan, and posts the refreshed review', async () => {
    await toReview('eligible')
    ready()
    await st().sendLoan('$90,000')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.amount_range')
    expect(loan().amount).toBe(5_000)
    await st().sendLoan('make it 2 years')
    expect(loan()).toMatchObject({ months: 24, ack: false })
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.updated [review]')
    await st().sendLoan('switch it to an educational loan')
    expect(loan()).toMatchObject({ loanType: 'educational', months: 24, stage: 'review' })
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.updated [review]')
  })

  it('a rate change at confirmation sends nothing, says what changed and asks for a fresh confirmation', async () => {
    await toReview('quote_change')
    const reviewed = loan().quote!
    ready()
    await st().confirm()
    expect(allRequests()).toHaveLength(0)
    expect(loan()).toMatchObject({ stage: 'review', ack: false })
    expect(loan().quote!.ratePct).toBe(8.25)
    expect(loan().changes?.list.map((c) => c.field)).toEqual(expect.arrayContaining(['ratePct', 'perPaycheck', 'totalInterest']))
    expect(loan().quote!.perPaycheck).toBeGreaterThan(reviewed.perPaycheck)
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.say.rate_changed', card: 'review', vars: { was: 8, rate: 8.25 } })
    ready()
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(allRequests()[0].payload.quote.ratePct).toBe(8.25)
  })
})

describe('spousal consent required', () => {
  it('pauses before reading the HR record, then needs the promissory note signed before Confirm works', async () => {
    await open('signature')
    await st().sendLoan('$5,000')
    expect(loan().stage).toBe('permission')
    expect(loan().checks).toEqual({ done: LOAN_CHECKS.indexOf('documents'), pausedAt: 'documents' })
    expect(loan().lookup).toBeUndefined()

    await st().answerPermission(true)
    expect(loan()).toMatchObject({ stage: 'type', amount: 5_000 })
    expect(loan().lookup).toMatchObject({ signatureRequired: true, spousalConsentRequired: true })

    st().chooseType('educational')
    st().chooseTerm(48)
    st().setAck(true)
    expect(canConfirm(loan())).toBe(false)
    await st().confirm()
    expect(allRequests()).toHaveLength(0)
    st().sign()
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(allRequests()[0].payload).toMatchObject({ type: 'educational', spousalConsent: 'pending' })
    expect(loan().decision).toBe('awaiting_spousal_consent')
  })

  it('stops, without reading the record, when permission is not given', async () => {
    await open('signature')
    await st().sendLoan('$5,000')
    await st().answerPermission(false)
    expect(loan()).toMatchObject({ stage: 'stopped', stop: { reason: 'declined' } })
    expect(loan().lookup).toBeUndefined()
  })
})

describe('missing or conflicting data', () => {
  it('stops at the pay schedule when profile and payroll disagree, and offers the manual path or support', async () => {
    await open('conflict')
    await st().sendLoan('$5,000')
    expect(loan().stage).toBe('stopped')
    expect(loan().checks).toEqual({ done: LOAN_CHECKS.indexOf('pay_schedule'), failedAt: 'pay_schedule' })
    expect(loan().stop).toMatchObject({ reason: 'conflict', profile: 'monthly', payroll: 'biweekly' })
    expect(loan().lookup).toBeUndefined()
    expect(turns().at(-1)).toBe('ai: assist.ws.say.stopped [stopped]')
    // Nothing more can be chosen or sent from here
    await st().sendLoan('home loan, 3 years')
    expect(turns().at(-1)).toBe('ai: assist.ws.reply.stopped')
    expect(allRequests()).toHaveLength(0)
  })

  it('stops when the pay schedule is missing, without guessing one', async () => {
    expect(lookupLoan({ ...RECORD, payFrequency: undefined }, scenarioFor('eligible'), [])).toMatchObject({ ok: false, reason: 'missing' })
    record = { ...RECORD, payFrequency: undefined }
    await open('eligible')
    await st().sendLoan('$5,000')
    expect(loan()).toMatchObject({ stage: 'stopped', stop: { reason: 'missing' } })
  })

  it('says loans are not available when three are open', async () => {
    record = { ...RECORD, openLoans: 3 }
    await open('eligible')
    await st().sendLoan('$5,000')
    expect(loan().stage).toBe('stopped')
    expect(loan().checks.failedAt).toBe('existing')
  })
})

describe('no duplicate requests', () => {
  it('a double click sends one request, and nothing more after the receipt', async () => {
    await toReview('eligible')
    ready()
    await Promise.all([st().confirm(), st().confirm(), st().confirm()])
    expect(allRequests()).toHaveLength(1)
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(turns().filter((x) => x === 'you: assist.ws.user.confirm')).toHaveLength(1)
  })

  it('the service returns the same request for the same key', async () => {
    const quote = quoteLoan({ amount: 5_000, months: 36, ratePct: 8, fees: 10, payFrequency: 'monthly' })
    const payload = { type: 'home' as const, quote, spousalConsent: 'not_required' as const }
    const [a, b] = await Promise.all([submitLoanRequest('k1', payload, scenarioFor('eligible')), submitLoanRequest('k1', payload, scenarioFor('eligible'))])
    const c = await submitLoanRequest('k1', payload, scenarioFor('eligible'))
    expect(a.id).toBe(b.id)
    expect(c.id).toBe(a.id)
    expect(allRequests()).toHaveLength(1)
  })

  it('a timeout checks the request status, finds the original request and does not send another', async () => {
    await toReview('timeout')
    ready()
    const { seen, unsub } = watchStages()
    await st().confirm()
    unsub()
    expect(seen).toEqual(['confirming', 'submitting', 'checking', 'receipt'])
    expect(allRequests()).toHaveLength(1)
    expect(await lookupRequest(loan().key)).toMatchObject({ id: loan().request!.id })
  })
})

describe('leaving and coming back', () => {
  it('picks up at the type question, welcoming the participant back once', async () => {
    await open('eligible')
    await st().sendLoan('$5,000')
    st().closeLoan()
    expect(hasLoanDraft(loan())).toBe(true)
    await st().openLoan()
    st().closeLoan()
    await st().openLoan()
    expect(loan()).toMatchObject({ stage: 'type', amount: 5_000, resumed: true })
    expect(turns().filter((x) => x.includes('resumed'))).toEqual(['ai: assist.ws.resumed_type [types]'])
  })

  it('picks up at the term question with the type kept', async () => {
    await open('eligible')
    await st().sendLoan('$5,000')
    st().chooseType('home')
    st().closeLoan()
    await st().openLoan()
    expect(loan()).toMatchObject({ stage: 'term', loanType: 'home' })
    expect(loan().log.at(-1)).toMatchObject({ key: 'assist.ws.resumed_term', card: 'terms', vars: { amount: 5_000, type: 'home' } })
  })

  it('brings a review back unticked, so it is confirmed again before anything is sent', async () => {
    await toReview('eligible')
    ready()
    st().closeLoan()
    await st().openLoan()
    expect(loan()).toMatchObject({ stage: 'review', amount: 5_000, loanType: 'home', months: 36, ack: false })
    expect(canConfirm(loan())).toBe(false)
  })

  it('saves the draft in the browser and restores it after a reload, minus anything in flight', async () => {
    await toReview('eligible')
    ready()
    const opts = useAssistant.persist.getOptions()
    const saved = opts.partialize!(st()) as { loan: LoanState; scenarioId: ScenarioId }
    expect(saved.loan).toMatchObject({ stage: 'review', amount: 5_000, loanType: 'home', months: 36 })
    const restored = opts.merge!({ ...saved, loan: { ...saved.loan, stage: 'submitting' } }, st()) as ReturnType<typeof st>
    expect(restored.loan).toMatchObject({ stage: 'review', amount: 5_000, months: 36, ack: false })
    // Checks that were still running: back to the amount, with their card gone
    const rerun = opts.merge!({ ...saved, loan: { ...saved.loan, stage: 'lookup' } }, st()) as ReturnType<typeof st>
    expect(rerun.loan.stage).toBe('amount')
    expect(rerun.loan.log.some((e) => e.from === 'assistant' && e.card === 'checks')).toBe(false)
  })

  it('shows the receipt and status again after the request was sent', async () => {
    await toReview('eligible')
    ready()
    await st().confirm()
    const ref = loan().request!.ref
    st().closeLoan()
    await st().openLoan()
    expect(loan()).toMatchObject({ stage: 'receipt' })
    expect(loan().request!.ref).toBe(ref)
    expect(allRequests()).toHaveLength(1)
  })

  it('starts over from the first question', async () => {
    await toReview('eligible')
    await st().resetLoan()
    expect(turns()).toEqual(['ai: assist.ws.say.ask_amount'])
    expect(loan().stage).toBe('amount')
    expect(blank('amount', 'loanType', 'quote')).toBe(true)
  })
})

describe('withdrawals', () => {
  it('shows the options, asks for a reason only when needed, and blocks an unavailable one with no submit', async () => {
    st().setTask('withdrawal')
    st().setScenario('eligible')
    await st().reply('ask_withdraw')
    const w = () => st().withdrawal
    expect(w().stage).toBe('options')
    expect(w().lookup!.choices.map((c) => [c.kind, c.available])).toEqual([
      ['hardship', true],
      ['rollover_aftertax', true],
      ['age_59', false],
    ])

    st().chooseWithdrawal('age_59')
    expect(w().stage).toBe('blocked')
    expect(cards(w().messages).at(-1)).toBe('w_blocked')
    expect(w().lookup!.choices.find((c) => c.kind === 'age_59')!.blocked).toEqual({ rule: 'age', opensAtAge: 59.5, age: 38 })

    // Nothing to submit from there: no ready card, no reason asked
    expect(cards(w().messages)).not.toContain('w_ready')
    expect(w().replies).toEqual([])

    st().changeOption()
    expect(w().stage).toBe('options')
    expect(w().messages.at(-1)).toMatchObject({ type: 'w_options', onlyAvailable: true })
    st().chooseWithdrawal('rollover_aftertax')
    expect(w().stage).toBe('ready')
    expect(w().reason).toBeUndefined()

    st().changeOption()
    st().chooseWithdrawal('hardship')
    expect(w().stage).toBe('reason')
    expect(texts(w().messages).at(-1)).toBe('assist.w.ask_reason')
    expect(w().replies).toContain('reason_medical')
    await st().reply('reason_medical')
    expect(w().stage).toBe('ready')
    expect(w().reason).toBe('medical')
  })

  it('opens the age 59½ option once the participant reaches it', () => {
    const open = lookupWithdrawal({ ...RECORD, age: 60 }).choices.find((c) => c.kind === 'age_59')!
    expect(open.available).toBe(true)
  })
})

describe('quotes and script', () => {
  it('works out per-paycheck estimates for other pay schedules', () => {
    const monthly = quoteLoan({ amount: 5_000, months: 36, ratePct: 8, fees: 10, payFrequency: 'monthly' })
    const biweekly = quoteLoan({ ...monthly, payFrequency: 'biweekly' })
    expect(biweekly.payments).toBe(78)
    expect(biweekly.perPaycheck).toBeLessThan(monthly.perPaycheck / 2)
    expect(quoteChanges(monthly, monthly)).toEqual([])
  })

  it('reads amounts and terms without mistaking one for the other', () => {
    expect(parseAmount('Can I borrow $5,000?')).toBe(5_000)
    expect(parseAmount('5k please')).toBe(5_000)
    expect(parseAmount('¿Puedo pedir 5 mil?')).toBe(5_000)
    expect(parseAmount('3 years')).toBeUndefined()
    expect(parseTermMonths('3 years')).toBe(36)
    expect(parseTermMonths('24 meses')).toBe(24)
    expect(classify('Can I borrow $5,000?')).toBe('loan')
    expect(classify('Can I withdraw money?')).toBe('withdrawal')
    expect(classify('Should I take 5 years?')).toBe('advice')
    expect(parseAmount('5.000')).toBe(5_000)
    expect(isYes('yes')).toBe(true)
    expect(isYes('Submit it')).toBe(true)
    expect(isYes('Can I submit online?')).toBe(false)
    expect(isYes('$5,000')).toBe(false)
    expect(parseLoanType('a home loan')).toBe('home')
    expect(parseLoanType('para la universidad')).toBe('educational')
    expect(parseLoanType('Personal')).toBe('personal')
    expect(parseLoanType('home or personal?')).toBeUndefined()
  })
})

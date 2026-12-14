/**
 * Loan and withdrawal assistant: services and scripted flows, with fictional fixtures only.
 * Run: npx vitest run src/features/loan-assistant
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { loanPayment } from '@/features/transactions/tx/txData'
import { canConfirm, secondsToReview, setRecordSource, useAssistant, type LoanStage, type Msg } from '../assistantStore'
import type { ScenarioId } from '../scenarios'
import { scenarioFor } from '../scenarios'
import { lookupLoan, lookupWithdrawal, type ParticipantRecord } from '../services/planService'
import { quoteChanges, quoteLoan } from '../services/quoteService'
import { allRequests, lookupRequest, resetRequests, setTiming, submitLoanRequest } from '../services/requestService'
import { classify, parseAmount, parseTermMonths } from '../script'

/** A fictional participant: the same figures the portal's default persona shows */
const RECORD: ParticipantRecord = {
  firstName: 'Alex',
  fullName: 'Alex Morgan',
  payFrequency: 'monthly',
  age: 38,
  vested: 249_800,
  loanLimit: 50_000,
  loanAvailable: 34_400,
  openLoans: 2,
  outstanding: 15_550,
  payout: { bankName: 'Chase', last4: '1234' },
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

function start(id: ScenarioId) {
  st().setTask('loan')
  st().setScenario(id)
}

beforeEach(() => {
  setTiming({ latencyMs: 1, timeoutMs: 25, decisionMs: 1, lookupStepMs: 0 })
  resetRequests()
  record = RECORD
})

describe('eligible loan with details on file', () => {
  it('gets from "Can I borrow $5,000?" to a complete review without asking for anything on file', async () => {
    start('eligible')
    // Core AI asks for an amount; "Can I borrow $5,000?" is a suggestion, not a message already sent
    expect(texts(loan().messages)).toEqual(['assist.loan.hello', 'assist.loan.ask_amount'])
    expect(loan().messages.some((m) => m.from === 'user')).toBe(false)
    expect(loan().replies).toEqual(['ask_5000'])
    await st().reply('ask_5000')

    const s = loan()
    // The result, then only the missing choice: the term, as quick replies with none picked or suggested
    expect(s.stage).toBe('term')
    expect(s.amount).toBe(5_000)
    expect(s.months).toBeUndefined()
    expect(s.quote).toBeUndefined()
    expect(texts(s.messages).slice(-2)).toEqual(['assist.loan.available', 'assist.loan.ask_term'])
    expect(s.replies).toEqual(['term_12', 'term_24', 'term_36', 'term_48', 'term_60'])
    // No review card until the term is chosen
    expect(cards(s.messages)).toEqual(['lookup'])
    // Details on file are reused, not asked for
    expect(s.lookup?.payFrequency).toBe('monthly')
    expect(s.lookup?.payout).toEqual({ bankName: 'Chase', last4: '1234' })
    expect(texts(s.messages).some((k) => /pay_schedule|bank/.test(k))).toBe(false)

    await st().reply('term_36')
    expect(loan().stage).toBe('review')
    expect(loan().replies).toEqual([])
    expect(cards(loan().messages)).toEqual(['lookup', 'review'])
    expect(loan().messages.at(-3)).toMatchObject({ from: 'user', key: 'assist.term', vars: { count: 3 } })
    const q = loan().quote!
    // Same math as the manual flow: monthly paychecks, so per paycheck = the monthly payment
    expect(q.perPaycheck).toBe(loanPayment(5_000, 36).payment)
    expect(q.payments).toBe(36)
    expect(q.netProceeds).toBe(4_950)
    expect(loan().metrics.fields).toEqual(['amount', 'months'])
    expect(secondsToReview(loan())).toBeGreaterThanOrEqual(0)

    // Consent is explicit: not confirmable until reviewed
    expect(canConfirm(loan())).toBe(false)
    st().setAck(true)
    expect(canConfirm(loan())).toBe(true)
    await st().confirm()

    expect(loan().stage).toBe('receipt')
    expect(allRequests()).toHaveLength(1)
    expect(loan().request?.status).toBe('submitted')
    // Submitted is not approved: the decision service says "in review" in this scenario
    expect(loan().decision).toBe('in_review')
  })

  it('shows the range for an amount outside it and lets the participant choose what to do', async () => {
    start('eligible')
    await st().send('Can I borrow $40,000?')
    expect(loan().stage).toBe('range')
    const range = loan().messages.find((m) => 'type' in m && m.type === 'range')
    expect(range).toMatchObject({ amount: 40_000, status: 'above' })
    expect(cards(loan().messages)).not.toContain('review')
    // No amount is picked for them; their next amount goes through the same check
    expect(loan().amount).toBe(40_000)
    expect(st().setAmount(500)).toEqual({ ok: false, status: 'below' })
    expect(st().setAmount(8_000)).toEqual({ ok: true })
    expect(loan().stage).toBe('term')
    expect(loan().months).toBeUndefined()
  })

  it('takes a typed term as the answer, and says why a typed amount outside the range changes nothing', async () => {
    start('eligible')
    await st().send('Can I borrow $5,000?')
    expect(loan().stage).toBe('term')
    await st().send('3 years')
    expect(loan().stage).toBe('review')
    expect(loan().months).toBe(36)
    // One message from the participant for it: what they typed
    expect(loan().messages.filter((m) => m.from === 'user')).toHaveLength(2)
    await st().send('make it $90,000')
    expect(loan().amount).toBe(5_000)
    expect(texts(loan().messages).at(-1)).toBe('assist.loan.amount_out')
  })

  it('refuses to advise, approve or make exceptions, in words', async () => {
    start('eligible')
    await st().reply('ask_5000')
    await st().send('Which term should I pick?')
    await st().send('Can you approve it now?')
    await st().send('Can you make an exception to the limit?')
    expect(texts(loan().messages).slice(-3)).toEqual(['assist.guard.advice', 'assist.guard.approval', 'assist.guard.exception'])
    expect(loan().months).toBeUndefined()
  })
})

describe('quote changes before confirmation', () => {
  it('shows what changed and asks for a fresh confirmation; nothing is sent until then', async () => {
    start('quote_change')
    await st().reply('ask_5000')
    await st().reply('term_36')
    const reviewed = loan().quote!
    st().setAck(true)
    await st().confirm()

    expect(allRequests()).toHaveLength(0)
    expect(loan().stage).toBe('review')
    expect(loan().ack).toBe(false)
    expect(loan().quote!.ratePct).toBe(8.75)
    expect(loan().changes?.reason).toBe('rate')
    const fields = loan().changes!.list.map((c) => c.field)
    expect(fields).toEqual(expect.arrayContaining(['ratePct', 'perPaycheck', 'totalInterest']))
    expect(loan().quote!.perPaycheck).toBeGreaterThan(reviewed.perPaycheck)
    expect(texts(loan().messages)).toContain('assist.loan.quote_changed')

    // Confirming again, on the new quote, sends it
    st().setAck(true)
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(allRequests()[0].payload.quote.ratePct).toBe(8.75)
  })

  it('needs a fresh review after the participant edits the amount or term', async () => {
    start('eligible')
    await st().reply('ask_5000')
    await st().reply('term_36')
    st().setAck(true)
    st().setMonths(24)
    expect(loan().ack).toBe(false)
    expect(loan().changes).toMatchObject({ reason: 'edit' })
    expect(canConfirm(loan())).toBe(false)
    // Entered values are kept through the edit
    expect(loan().amount).toBe(5_000)
    st().setAck(true)
    st().setAmount(6_000)
    expect(loan().ack).toBe(false)
    expect(loan().months).toBe(24)
    expect(loan().quote!.amount).toBe(6_000)
  })
})

describe('signature and spousal consent required', () => {
  it('asks before reading the HR record, then shows both steps and does not bypass them', async () => {
    start('signature')
    await st().reply('ask_5000')
    expect(loan().stage).toBe('permission')
    expect(loan().lookup).toBeUndefined()

    await st().answerPermission(true)
    expect(loan().stage).toBe('term')
    expect(loan().lookup).toMatchObject({ signatureRequired: true, spousalConsentRequired: true })

    await st().reply('term_48')
    st().setAck(true)
    expect(canConfirm(loan())).toBe(false)
    await st().confirm()
    expect(allRequests()).toHaveLength(0)

    st().sign()
    expect(canConfirm(loan())).toBe(true)
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
    expect(allRequests()[0].payload).toMatchObject({ spousalConsent: 'pending' })
    expect(allRequests()[0].payload.signedAt).toBeTypeOf('number')
    expect(loan().decision).toBe('awaiting_spousal_consent')
  })

  it('a changed term needs a new signature', async () => {
    start('signature')
    await st().reply('ask_5000')
    await st().answerPermission(true)
    await st().reply('term_48')
    st().sign()
    st().setMonths(60)
    expect(loan().signedAt).toBeUndefined()
  })

  it('stops, without reading the record, when permission is not given', async () => {
    start('signature')
    await st().reply('ask_5000')
    await st().answerPermission(false)
    expect(loan().stage).toBe('stopped')
    expect(loan().lookup).toBeUndefined()
    expect(cards(loan().messages)).toEqual(['permission', 'stopped'])
  })
})

describe('no duplicate requests', () => {
  it('a double click sends one request', async () => {
    start('eligible')
    await st().reply('ask_5000')
    await st().reply('term_36')
    st().setAck(true)
    await Promise.all([st().confirm(), st().confirm(), st().confirm()])
    expect(allRequests()).toHaveLength(1)
    // And confirming again after the receipt sends nothing
    await st().confirm()
    expect(allRequests()).toHaveLength(1)
  })

  it('the service returns the same request for the same key', async () => {
    const quote = quoteLoan({ amount: 5_000, months: 36, ratePct: 8.5, originationFee: 50, payFrequency: 'monthly' })
    const payload = { quote, spousalConsent: 'not_required' as const }
    const [a, b] = await Promise.all([submitLoanRequest('k1', payload, scenarioFor('eligible')), submitLoanRequest('k1', payload, scenarioFor('eligible'))])
    const c = await submitLoanRequest('k1', payload, scenarioFor('eligible'))
    expect(a.id).toBe(b.id)
    expect(c.id).toBe(a.id)
    expect(allRequests()).toHaveLength(1)
  })

  it('a timeout shows "Checking request status", finds the original request and does not send another', async () => {
    start('timeout')
    await st().reply('ask_5000')
    await st().reply('term_36')
    st().setAck(true)
    const { seen, unsub } = watchStages()
    await st().confirm()
    unsub()
    expect(seen).toEqual(['confirming', 'submitting', 'checking', 'receipt'])
    expect(allRequests()).toHaveLength(1)
    expect(loan().request?.key).toBe(loan().key)
    expect(await lookupRequest(loan().key)).toMatchObject({ id: loan().request!.id })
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

describe('missing or conflicting data', () => {
  it('stops and offers the manual path when profile and payroll disagree', async () => {
    start('conflict')
    await st().reply('ask_5000')
    expect(loan().stage).toBe('stopped')
    expect(cards(loan().messages)).toEqual(['lookup', 'stopped'])
    const stopped = loan().messages.at(-1)
    expect(stopped).toMatchObject({ stop: { reason: 'conflict', profile: 'monthly', payroll: 'biweekly' } })
  })

  it('stops when the pay schedule is missing', () => {
    expect(lookupLoan({ ...RECORD, payFrequency: undefined }, scenarioFor('eligible'), [])).toMatchObject({ ok: false, reason: 'missing' })
  })

  it('says loans are not available when three are open', () => {
    expect(lookupLoan({ ...RECORD, openLoans: 3 }, scenarioFor('eligible'), [])).toMatchObject({ ok: false, reason: 'not_available', why: 'max_loans' })
  })
})

describe('decision service', () => {
  it('shows approval only when the decision service returns it', async () => {
    start('approved')
    await st().reply('ask_5000')
    await st().reply('term_12')
    st().setAck(true)
    await st().confirm()
    expect(loan().decision).toBe('approved')
  })
})

describe('quotes and script', () => {
  it('works out per-paycheck estimates for other pay schedules', () => {
    const monthly = quoteLoan({ amount: 5_000, months: 36, ratePct: 8.5, originationFee: 50, payFrequency: 'monthly' })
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
  })
})

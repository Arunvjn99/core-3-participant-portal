/**
 * The Withdrawal Assistant's full flow: the plan's rules, the estimate's arithmetic, and the conversation, with a
 * fictional participant only. The screens are checked in the browser.
 * Run: npx vitest run src/features/loan-assistant
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { ParticipantRecord } from '../services/planService'
import { allRequests, setTiming } from '../services/requestService'
import { WITHDRAWAL_PLAN, wdPresets, wdQuote, wdTypes } from '../services/withdrawalPlan'
import { WD_CHECKS, setWdRecordSource, useWithdrawal, wdCanConfirm, wdQuoteOf } from '../withdrawalStore'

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
  address: '100 Example Street, Seattle, WA 98101',
  withdrawalMax: { hardship: 140_900, rollover_aftertax: 38_500, age_59: 234_200 },
}
setWdRecordSource(() => RECORD)
setTiming({ lookupStepMs: 0, latencyMs: 0 })

const store = () => useWithdrawal.getState()
const wd = () => store().wd
const keys = () => wd().log.map((e) => (e.from === 'user' ? `you: ${'text' in e ? e.text : e.key}` : `ai: ${e.key}${e.card ? ` [${e.card}]` : ''}`))

beforeEach(() => store().reset())

describe('the plan’s withdrawal rules', () => {
  it('opens the in-service types to someone working at 38, and says why the others are closed', () => {
    const types = wdTypes(38, true)
    expect(types.map((x) => x.id)).toEqual(WITHDRAWAL_PLAN.types)
    expect(types.filter((x) => !x.open).map((x) => [x.id, x.closed])).toEqual([
      ['rmd', 'rmd'],
      ['separation', 'separation'],
    ])
    expect(types.find((x) => x.id === 'hardship')?.max).toBe(79_150)
    expect(types.find((x) => x.id === 'qbad')?.max).toBe(5_000)
  })

  it('works out the reference estimate: $5,000 by EFT is $3,945 after taxes and fees', () => {
    expect(wdQuote(5_000, 'eft')).toEqual({ gross: 5_000, federal: 1_000, state: 0, paymentFee: 5, withdrawalFee: 50, deductions: 1_055, net: 3_945 })
  })

  it('offers only round amounts under the limit', () => {
    expect(wdPresets(5_000)).toEqual([1_000, 2_500])
  })
})

describe('the conversation', () => {
  it('greets, checks, then asks for the type, amount and payment in turn, with nothing chosen for them', async () => {
    expect(keys()).toEqual(['ai: assist.wd.say.hello'])
    await store().begin()
    expect(wd().checksDone).toBe(WD_CHECKS.length)
    expect(wd().stage).toBe('type')
    expect(wd().type).toBeUndefined()

    store().chooseType('hardship')
    expect(wd().stage).toBe('amount')
    expect(wd().amount).toBeUndefined()

    store().chooseAmount(5_000)
    expect(wd().stage).toBe('payment')
    expect(wd().payment).toBeUndefined()

    store().choosePayment('eft')
    expect(wd().stage).toBe('review')
    expect(wdQuoteOf(wd())?.net).toBe(3_945)
    expect(keys().slice(-1)).toEqual(['ai: assist.wd.say.review [review]'])
  })

  it('explains a closed type and stays on the types', async () => {
    await store().begin()
    store().chooseType('separation')
    expect(wd().stage).toBe('type')
    expect(wd().type).toBeUndefined()
    expect(keys().slice(-1)).toEqual(['ai: assist.wd.say.closed_separation [types]'])
  })

  it('turns down an amount outside the plan and keeps asking', async () => {
    await store().begin()
    store().chooseType('qbad')
    await store().send('$6,000')
    expect(wd().stage).toBe('amount')
    expect(keys().slice(-1)).toEqual(['ai: assist.wd.say.amount_range'])
    await store().send('entire balance')
    expect(wd().amount).toBe(5_000)
    expect(wd().entire).toBe(true)
  })

  it('understands typed answers for the type and the payment', async () => {
    await store().send('what can I take out?')
    expect(wd().stage).toBe('type')
    await store().send('hardship please')
    expect(wd().type).toBe('hardship')
    await store().send('2500')
    await store().send('mail me a check')
    expect(wd().payment).toBe('check')
    expect(wd().stage).toBe('review')
  })

  it('never answers whether to withdraw', async () => {
    await store().begin()
    await store().send('should I withdraw?')
    expect(keys().slice(-1)).toEqual(['ai: assist.guard.advice_w'])
  })
})

describe('the estimate', () => {
  const toReview = async () => {
    await store().begin()
    store().chooseType('hardship')
    store().chooseAmount(5_000)
    store().choosePayment('eft')
  }

  it('sends nothing until the box is ticked and Confirm is pressed, then creates one request', async () => {
    const before = allRequests().length
    await toReview()
    expect(wdCanConfirm(wd())).toBe(false)
    await store().confirm()
    expect(wd().stage).toBe('review')
    store().setAck(true)
    await store().confirm()
    expect(wd().stage).toBe('receipt')
    expect(wd().request?.ref).toMatch(/^DEMO-WD-\d+$/)
    expect(wd().request?.quote.net).toBe(3_945)
    expect(allRequests().length).toBe(before)
  })

  it('asks for the box again after any change, and keeps amounts within the new type', async () => {
    await toReview()
    store().setAck(true)
    store().setPayment('check')
    expect(wd().ack).toBe(false)
    expect(store().setAmount(90_000)).toBe(false)
    expect(store().setAmount(20_000)).toBe(true)
    store().setType('qbad')
    expect(wd().amount).toBe(5_000)
    store().setType('separation')
    expect(wd().type).toBe('qbad')
  })
})

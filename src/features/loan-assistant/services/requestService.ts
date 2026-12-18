import type { Scenario } from '../scenarios'
import type { LoanType } from './loanPlan'
import type { LoanQuote } from './quoteService'

/**
 * The fictional loan request service and decision service. Nothing leaves the browser: requests live in memory.
 * One request per idempotency key, however many times it is sent (double clicks, retries after a timeout).
 * "Submitted" is all a request says until the decision service answers; only that service can say "approved".
 */

export interface LoanRequestPayload {
  type: LoanType
  quote: LoanQuote
  /** When the participant signed the agreement, if the plan asked for a signature */
  signedAt?: number
  spousalConsent: 'not_required' | 'pending'
}

export interface LoanRequest {
  id: string
  /** Reference shown on the receipt */
  ref: string
  key: string
  submittedAt: number
  payload: LoanRequestPayload
  status: 'submitted'
}

export type Decision = 'in_review' | 'approved' | 'awaiting_spousal_consent'

/** Simulated network timing, shortened in tests */
export const TIMING = { latencyMs: 650, timeoutMs: 3500, decisionMs: 900, lookupStepMs: 240 }

export function setTiming(patch: Partial<typeof TIMING>) {
  Object.assign(TIMING, patch)
}

export class RequestTimeout extends Error {
  constructor() {
    super('The request service did not answer in time')
    this.name = 'RequestTimeout'
  }
}

const byKey = new Map<string, LoanRequest>()
const inflight = new Map<string, Promise<LoanRequest>>()
/** Keys whose first response the timeout demo has already lost */
const lost = new Set<string>()
let seq = 0

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** The service side: creates the request once per key and returns the same one after that */
function create(key: string, payload: LoanRequestPayload): LoanRequest {
  const existing = byKey.get(key)
  if (existing) return existing
  seq += 1
  const req: LoanRequest = {
    id: `req_${seq}`,
    ref: `DEMO-LN-${String(1000 + seq)}`,
    key,
    submittedAt: Date.now(),
    payload,
    status: 'submitted',
  }
  byKey.set(key, req)
  return req
}

/**
 * Sends a loan request. A second call with the same key while the first is in flight gets the first call's answer.
 * Rejects with RequestTimeout when no answer comes back in time; the request may still have been created, so the
 * caller looks it up with `lookupRequest` before trying again.
 */
export function submitLoanRequest(key: string, payload: LoanRequestPayload, scenario: Scenario): Promise<LoanRequest> {
  const pending = inflight.get(key)
  if (pending) return pending
  const call = new Promise<LoanRequest>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RequestTimeout()), TIMING.timeoutMs)
    setTimeout(() => {
      const req = create(key, payload)
      // The timeout demo: the request is created, but its response never reaches the browser
      if (scenario.dropFirstResponse && !lost.has(key)) {
        lost.add(key)
        return
      }
      clearTimeout(timer)
      resolve(req)
    }, TIMING.latencyMs)
  }).finally(() => inflight.delete(key))
  inflight.set(key, call)
  return call
}

/** Looks up a request by the key it was sent with */
export async function lookupRequest(key: string): Promise<LoanRequest | null> {
  await wait(TIMING.latencyMs)
  return byKey.get(key) ?? null
}

/** The decision service. It approves only when the scenario says so, and never before spousal consent is in. */
export async function decideRequest(req: LoanRequest, scenario: Scenario): Promise<Decision> {
  await wait(TIMING.decisionMs)
  if (req.payload.spousalConsent === 'pending') return 'awaiting_spousal_consent'
  return scenario.decision === 'approved' ? 'approved' : 'in_review'
}

export const allRequests = () => [...byKey.values()]

/** Clears the request store (tests and "start over" in the demo) */
export function resetRequests() {
  byKey.clear()
  inflight.clear()
  lost.clear()
}

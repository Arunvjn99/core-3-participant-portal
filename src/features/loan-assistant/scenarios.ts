import type { PayrollFrequency } from '@/features/profile/profileData'

/**
 * Demo scenarios for the loan and withdrawal assistant. Each one sets how the fictional plan, payroll, HR and request
 * systems behave, so every case the assistant has to handle can be shown and tested without a live system.
 * Everything here is fictional: no real person, account or transaction.
 */
export type ScenarioId = 'eligible' | 'quote_change' | 'signature' | 'timeout' | 'conflict' | 'approved'

export const SCENARIOS: ScenarioId[] = ['eligible', 'quote_change', 'signature', 'timeout', 'conflict', 'approved']

export interface Scenario {
  id: ScenarioId
  /** The plan's loan rate after a prime rate update that lands between the review and the confirmation */
  rateUpdatePct?: number
  /** The plan asks for a separate e-signature on the loan agreement */
  signatureRequired: boolean
  /** The plan needs spousal consent from married participants, which means reading marital status from HR */
  spousalConsentRule: boolean
  /** Marital status in the fictional HR record, read only with the participant's permission */
  hrMaritalStatus: 'married' | 'single'
  /** Pay schedule in the fictional payroll record; when set and different from the profile, the two conflict */
  payrollFrequency?: PayrollFrequency
  /** The first submission's response never arrives, although the request was created */
  dropFirstResponse: boolean
  /** What the decision service says once a request is in */
  decision: 'in_review' | 'approved'
}

const BASE: Omit<Scenario, 'id'> = {
  signatureRequired: false,
  spousalConsentRule: false,
  hrMaritalStatus: 'married',
  dropFirstResponse: false,
  decision: 'in_review',
}

const OVERRIDES: Record<ScenarioId, Partial<Scenario>> = {
  eligible: {},
  quote_change: { rateUpdatePct: 8.75 },
  signature: { signatureRequired: true, spousalConsentRule: true },
  timeout: { dropFirstResponse: true },
  conflict: { payrollFrequency: 'biweekly' },
  approved: { decision: 'approved' },
}

export const scenarioFor = (id: ScenarioId): Scenario => ({ ...BASE, ...OVERRIDES[id], id })

export const isScenarioId = (v: unknown): v is ScenarioId => typeof v === 'string' && (SCENARIOS as string[]).includes(v)

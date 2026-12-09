import { useCallback } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'

export type TxFlowId = 'loan' | 'withdrawal' | 'transfer' | 'rebalance' | 'rollover'

/** Where a flow is started from and goes back to: loans and withdrawals have their own page, the rest the Transaction Center */
export const flowHome = (flow: TxFlowId) =>
  flow === 'loan' || flow === 'withdrawal' ? { to: '/loans-withdrawals', label: 'tx.common.lw_home' } : { to: '/transactions', label: 'tx.common.center' }

export interface TxDraft {
  /** The flow's own answers; each flow types this with `useTxFlow<T>()` */
  data: Record<string, unknown>
  /** Furthest step reached, 1-based, for the draft's progress */
  step: number
  /** Steps in the flow, for the progress bar on the Transaction Center */
  steps: number
  startedAt: number
  updatedAt: number
}

interface TxFlowState {
  drafts: Partial<Record<TxFlowId, TxDraft>>
  patch: (flow: TxFlowId, data: Record<string, unknown>) => void
  reach: (flow: TxFlowId, step: number, steps: number) => void
  clear: (flow: TxFlowId) => void
}

/**
 * Answers in each transaction flow, kept in browser storage so a request left half way shows on the Transaction Center
 * as a draft to resume (the same answers come back). Cleared when the request is submitted or the draft discarded.
 */
export const useTxFlowStore = create<TxFlowState>()(
  persist(
    (set) => ({
      drafts: {},
      patch: (flow, data) =>
        set((s) => {
          const now = Date.now()
          const cur = s.drafts[flow]
          return { drafts: { ...s.drafts, [flow]: { step: 1, steps: 1, startedAt: now, ...cur, data: { ...cur?.data, ...data }, updatedAt: now } } }
        }),
      reach: (flow, step, steps) =>
        set((s) => {
          const cur = s.drafts[flow]
          // A flow only becomes a draft once something has been answered
          if (!cur) return s
          return { drafts: { ...s.drafts, [flow]: { ...cur, step: Math.max(cur.step, step), steps } } }
        }),
      clear: (flow) =>
        set((s) => {
          const next = { ...s.drafts }
          delete next[flow]
          return { drafts: next }
        }),
    }),
    { name: 'tx_flow_drafts', storage: createJSONStorage(() => localStorage) },
  ),
)

/** One flow's answers and a setter that merges into them */
export function useTxFlow<T extends object>(flow: TxFlowId) {
  const data = useTxFlowStore((s) => s.drafts[flow]?.data) as Partial<T> | undefined
  const patchStore = useTxFlowStore((s) => s.patch)
  const clearStore = useTxFlowStore((s) => s.clear)
  const set = useCallback((patch: Partial<T>) => patchStore(flow, patch as Record<string, unknown>), [patchStore, flow])
  const clear = useCallback(() => clearStore(flow), [clearStore, flow])
  return { data: (data ?? {}) as Partial<T>, set, clear }
}

/** The participant's age, from their enrollment details (35 when unknown) */
export function useParticipantAge(): number {
  return useEnrollmentDraftStore((s) => s.draftData?.personalization?.currentAge) ?? 35
}

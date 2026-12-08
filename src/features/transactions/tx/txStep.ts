import { createContext, useContext } from 'react'
import type { TxFlowId } from './txFlowStore'

export interface TxStep {
  /** Label key under `tx.<flow>.steps.*` */
  key: string
  /** Path under `/transactions/<flow>`; '' for the first step */
  path: string
}

export interface TxFlowCtx {
  flow: TxFlowId
  steps: TxStep[]
  index: number
  next: () => void
  back: () => void
  goTo: (key: string) => void
  /** After submitting: show the done screen for the tracked request (which then forgets the draft) */
  finish: (trackedId: string) => void
}

export const FlowContext = createContext<TxFlowCtx | null>(null)

export function useTxStep(): TxFlowCtx {
  const ctx = useContext(FlowContext)
  if (!ctx) throw new Error('useTxStep must be used inside TxFlowLayout')
  return ctx
}

export const pathOf = (flow: TxFlowId, s: TxStep) => (s.path ? `/transactions/${flow}/${s.path}` : `/transactions/${flow}`)

import type { TxFlowId } from './txFlowStore'
import type { TxStep } from './txStep'

/**
 * The steps of every transaction flow, in order. Each step is a route under `/transactions/<flow>` and its label is
 * `tx.<flow>.steps.<key>`. The Transaction Center uses these to resume a draft at the step it was left on.
 */
export const TX_STEPS: Record<TxFlowId, TxStep[]> = {
  loan: [
    { key: 'amount', path: '' },
    { key: 'payment', path: 'payment' },
    { key: 'documents', path: 'documents' },
    { key: 'review', path: 'review' },
  ],
  withdrawal: [
    { key: 'type', path: '' },
    { key: 'amount', path: 'amount' },
    { key: 'certify', path: 'certify' },
    { key: 'review', path: 'review' },
  ],
  transfer: [
    { key: 'what', path: '' },
    { key: 'move', path: 'move' },
    { key: 'review', path: 'review' },
  ],
  rebalance: [
    { key: 'target', path: '' },
    { key: 'trades', path: 'trades' },
    { key: 'review', path: 'review' },
  ],
  rollover: [
    { key: 'start', path: '' },
    { key: 'money', path: 'money' },
    { key: 'send', path: 'send' },
    { key: 'review', path: 'review' },
  ],
}

/** Where to pick a draft up: the furthest step it reached */
export function resumePath(flow: TxFlowId, step: number): string {
  const steps = TX_STEPS[flow]
  const s = steps[Math.min(Math.max(step, 1), steps.length) - 1]
  return s.path ? `/transactions/${flow}/${s.path}` : `/transactions/${flow}`
}

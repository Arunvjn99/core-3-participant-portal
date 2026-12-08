import { useMemo } from 'react'
import type { Allocation } from '@/features/plan/electionsData'
import { useElectionsStore } from '@/features/plan/electionsStore'
import type { AlertChannel } from '../../tracking/timeline'
import { useTxFlow } from '../txFlowStore'
import { TX_STEPS } from '../txSteps'
import { currentMix, tradesFor } from './rebalanceData'

export interface RebalanceDraft {
  /** Target percent per fund ticker, whole numbers */
  targets: Allocation
  autoRebalance: boolean
  /** Also make the targets the election for future contributions */
  applyFuture: boolean
  alerts: AlertChannel[]
}

export const REBALANCE_STEPS = TX_STEPS.rebalance

/** The rebalance's answers so far, starting from the election, with today's mix and the trades to reach the targets */
export function useRebalanceDraft() {
  const { data, set, clear } = useTxFlow<RebalanceDraft>('rebalance')
  const investment = useElectionsStore((s) => s.investment)
  const mix = useMemo(() => currentMix(investment), [investment])
  // One target per fund held; a fund the draft has no target for is 0
  const targets: Allocation = Object.fromEntries(
    mix.rows.map((r) => [r.ticker, data.targets ? (data.targets[r.ticker] ?? 0) : (mix.election[r.ticker] ?? 0)]),
  )
  const d: RebalanceDraft = {
    autoRebalance: investment.autoRebalance,
    applyFuture: false,
    alerts: ['email'],
    ...data,
    targets,
  }
  const targetTotal = Object.values(targets).reduce((s, p) => s + p, 0)
  const differs = mix.rows.some((r) => targets[r.ticker] !== (mix.election[r.ticker] ?? 0))
  const plan = tradesFor(mix, targets)
  return { d, set, clear, investment, mix, targetTotal, differs, plan }
}

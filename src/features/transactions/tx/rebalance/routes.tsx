import type { RouteObject } from 'react-router-dom'
import { TxDone, TxFlowLayout } from '../ui'
import { REBALANCE_STEPS } from './rebalanceDraft'
import RebalanceTarget from './RebalanceTarget'
import RebalanceTrades from './RebalanceTrades'
import RebalanceReview from './RebalanceReview'

/** /transactions/rebalance: Target Mix → Trade Preview → Review, then the done screen */
export const rebalanceRoutes: RouteObject = {
  path: 'transactions/rebalance',
  element: <TxFlowLayout flow="rebalance" steps={REBALANCE_STEPS} />,
  children: [
    { index: true, element: <RebalanceTarget /> },
    { path: 'trades', element: <RebalanceTrades /> },
    { path: 'review', element: <RebalanceReview /> },
    { path: 'done', element: <TxDone flow="rebalance" /> },
  ],
}

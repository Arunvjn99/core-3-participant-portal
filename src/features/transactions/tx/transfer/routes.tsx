import type { RouteObject } from 'react-router-dom'
import { TxDone, TxFlowLayout } from '../ui'
import { TRANSFER_STEPS } from './transferDraft'
import TransferWhat from './TransferWhat'
import TransferMove from './TransferMove'
import TransferReview from './TransferReview'

/** /transactions/transfer: What to Change → Choose Funds → Review, then the done screen */
export const transferRoutes: RouteObject = {
  path: 'transactions/transfer',
  element: <TxFlowLayout flow="transfer" steps={TRANSFER_STEPS} />,
  children: [
    { index: true, element: <TransferWhat /> },
    { path: 'move', element: <TransferMove /> },
    { path: 'review', element: <TransferReview /> },
    { path: 'done', element: <TxDone flow="transfer" /> },
  ],
}

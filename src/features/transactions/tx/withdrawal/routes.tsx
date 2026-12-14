import type { RouteObject } from 'react-router-dom'
import { TxDone, TxFlowLayout } from '../ui'
import { WITHDRAWAL_STEPS } from './withdrawalDraft'
import WithdrawalType from './WithdrawalType'
import WithdrawalAmount from './WithdrawalAmount'
import WithdrawalCertify from './WithdrawalCertify'
import WithdrawalReview from './WithdrawalReview'

/** /transactions/withdrawal: Type → Amount & Taxes → Certify → Review, then the done screen */
export const withdrawalRoutes: RouteObject = {
  path: 'transactions/withdrawal',
  element: <TxFlowLayout flow="withdrawal" steps={WITHDRAWAL_STEPS} wide />,
  children: [
    { index: true, element: <WithdrawalType /> },
    { path: 'amount', element: <WithdrawalAmount /> },
    { path: 'certify', element: <WithdrawalCertify /> },
    { path: 'review', element: <WithdrawalReview /> },
    { path: 'done', element: <TxDone flow="withdrawal" /> },
  ],
}

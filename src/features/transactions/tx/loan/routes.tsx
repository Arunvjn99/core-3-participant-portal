import type { RouteObject } from 'react-router-dom'
import { TxDone, TxFlowLayout } from '../ui'
import { LOAN_STEPS } from './loanDraft'
import LoanAmount from './LoanAmount'
import LoanPayment from './LoanPayment'
import LoanDocuments from './LoanDocuments'
import LoanReview from './LoanReview'

/** /transactions/loan: Amount & Term → Payment & Repayment → Documents → Review, then the done screen */
export const loanRoutes: RouteObject = {
  path: 'transactions/loan',
  element: <TxFlowLayout flow="loan" steps={LOAN_STEPS} wide />,
  children: [
    { index: true, element: <LoanAmount /> },
    { path: 'payment', element: <LoanPayment /> },
    { path: 'documents', element: <LoanDocuments /> },
    { path: 'review', element: <LoanReview /> },
    { path: 'done', element: <TxDone flow="loan" /> },
  ],
}

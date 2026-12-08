import type { RouteObject } from 'react-router-dom'
import { TxDone, TxFlowLayout } from '../ui'
import { ROLLOVER_STEPS } from './rolloverDraft'
import RolloverStart from './RolloverStart'
import RolloverMoneyType from './RolloverMoneyType'
import RolloverSend from './RolloverSend'
import RolloverReview from './RolloverReview'

/** /transactions/rollover: Where From → Type of Money → How It Gets Here → Review, then the done screen */
export const rolloverRoutes: RouteObject = {
  path: 'transactions/rollover',
  element: <TxFlowLayout flow="rollover" steps={ROLLOVER_STEPS} />,
  children: [
    { index: true, element: <RolloverStart /> },
    { path: 'money', element: <RolloverMoneyType /> },
    { path: 'send', element: <RolloverSend /> },
    { path: 'review', element: <RolloverReview /> },
    { path: 'done', element: <TxDone flow="rollover" /> },
  ],
}

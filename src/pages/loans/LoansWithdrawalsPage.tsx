import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LoansBanner } from '@/features/transactions/tx/center/PlanStrip'
import { MoneyOutCards, OpenActivity } from '@/features/transactions/tx/center/MoneyOut'
import { openAssistant } from '@/features/loan-assistant/openAssistant'

/**
 * Loans and Withdrawals, a page of its own beside the Transaction Center: the banner, then two equal cards (Loan and
 * Withdrawal) that say whether each is open to the participant under their plan and start it, then any loans still
 * being repaid and requests still in progress, and a card that points to Transactions for past activity. Rates, terms, types, estimates and disclosures are inside each flow;
 * past activity is in Transactions. `?assist=loan|withdrawal` (plus `&demo=<scenario>`) opens Ask CORE AI with that
 * task loaded, and is then cleared from the address.
 */
export default function LoansWithdrawalsPage() {
  const [params, setParams] = useSearchParams()
  const assist = params.get('assist')
  const demo = params.get('demo')

  useEffect(() => {
    if (assist !== 'loan' && assist !== 'withdrawal') return
    openAssistant(assist, demo)
    setParams({}, { replace: true })
  }, [assist, demo, setParams])

  return (
    <div className="w-full min-w-0" data-page="loans-withdrawals">
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <div className="grid grid-cols-1 gap-5">
          <LoansBanner />

          <MoneyOutCards />

          <OpenActivity />
        </div>
      </div>
    </div>
  )
}

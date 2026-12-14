import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LoansBanner } from '@/features/transactions/tx/center/PlanStrip'
import { TakeMoneyOut } from '@/features/transactions/tx/center/TakeMoneyOut'
import { LoanRules, OtherRequests, YourLoans } from '@/features/transactions/tx/center/LoanServicing'
import { openAssistant } from '@/features/loan-assistant/openAssistant'

/**
 * Loans and Withdrawals, a page of its own beside the Transaction Center (it has its own place in the nav bar):
 * everything about borrowing from the plan or taking money out, laid out the way a US recordkeeper's participant
 * site does it rather than as app tiles. The balances first, then taking a loan or making a withdrawal with how much
 * is available (the same figures the flows start from), then the loans already open as a table with Pay Off and
 * Change Payment on each, the plan's loan rules, and the other requests as plain links (each opens a service request
 * with the topic filled in). The Loan and Withdrawal cards open Ask CORE AI with that task loaded; so does
 * `?assist=loan|withdrawal` (plus `&demo=<scenario>` for a demo scenario), which is then cleared from the address.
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

          <TakeMoneyOut />

          <YourLoans />

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <LoanRules />
            <OtherRequests />
          </div>
        </div>
      </div>
    </div>
  )
}

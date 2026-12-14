import { useMemo, useState } from 'react'
import { useTransactionTracker } from '@/features/transactions/tracking/trackerStore'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { allPlanHoldings } from '@/features/portfolio/portfolioData'
import { useAccounts } from '@/features/portfolio/usePlanAccount'
import { computeFeeReport } from './computeFees'
import { ADMIN_FEES, SERVICE_FEES, fundExpenseRatioPct } from './feeSchedule'

/**
 * The participant's fee report: their Total Balance and the funds they hold across every plan (the same figures as
 * the dashboard, Investments and Account Summary), each fund priced at its own expense ratio, plus the plan's fees.
 */
export function useFeeReport() {
  const tracked = useTransactionTracker((s) => s.items)
  const election = useElectionsStore((s) => s.investment)
  // Subscribes to the accounts (demo participant, 457(b)), so the holdings below follow them too
  const { balance } = useAccounts()
  const [year] = useState(() => new Date().getFullYear())

  const serviceFees = useMemo(
    () =>
      tracked
        .filter((tx) => !tx.cancelledAt && SERVICE_FEES[tx.type] && new Date(tx.submittedAt).getFullYear() === year)
        .map((tx) => ({ id: tx.id, type: tx.type, amount: SERVICE_FEES[tx.type], at: tx.submittedAt }))
        .sort((a, b) => b.at - a.at),
    [tracked, year],
  )

  const holdings = allPlanHoldings(election).map((h) => ({ name: h.fund.name, ticker: h.ticker, value: h.value, expenseRatioPct: fundExpenseRatioPct(h.fund) }))

  return { year, balance, report: computeFeeReport({ balance, holdings, admin: ADMIN_FEES, serviceFees }) }
}

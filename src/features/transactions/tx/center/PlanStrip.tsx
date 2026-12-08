import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT } from '@/features/enrollment/enrollmentUi'
import { activeLoans } from '../../planLoans'
import { TX_PLAN, usd } from '../txData'
import { CenterCard } from './centerParts'
import { CreateRequestMenu } from './CreateRequestMenu'

/**
 * The top of the Transaction Center: the page title on the dashboard's blue wash with Create a Request, the page's one
 * primary button, beside it; the plan's balance, what is vested and what is owed on loans underneath. These are the
 * figures every action below starts from.
 */
export function CenterHero() {
  const { t } = useTranslation()
  const loans = useMemo(() => activeLoans(), [])
  const owed = loans.reduce((s, l) => s + l.balance, 0)
  const monthly = loans.reduce((s, l) => s + l.payment, 0)
  const vestedPct = Math.round((TX_PLAN.vested / TX_PLAN.balance) * 100)

  const items = [
    { label: t('tx.center.plan_balance'), value: usd(TX_PLAN.balance), sub: TX_PLAN.name },
    { label: t('tx.center.vested'), value: usd(TX_PLAN.vested), sub: t('tx.center.vested_sub', { pct: vestedPct }) },
    {
      label: t('tx.center.loan_balance'),
      value: usd(owed),
      sub: loans.length ? t('tx.center.loan_balance_sub', { count: loans.length, payment: usd(monthly) }) : t('tx.center.no_loans'),
    },
  ]

  return (
    <CenterCard tone="blue" className="sm:px-7 sm:py-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className={cn('text-[28px] font-bold leading-tight tracking-tight', HEADING)}>{t('tx.center.title')}</h1>
          <p className={cn('mt-1 text-[15px] leading-snug', BODY_TEXT)}>{t('tx.center.subtitle')}</p>
        </div>
        <CreateRequestMenu />
      </div>
      <dl className="mt-6 grid divide-y divide-slate-900/[0.08] border-t border-slate-900/[0.08] pt-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:border-white/10">
        {items.map((it) => (
          <div key={it.label} className="py-3 first:pt-0 last:pb-0 sm:px-6 sm:py-0 sm:first:pl-0 sm:last:pr-0">
            <dt className={cn('truncate text-[12px] font-medium', MUTED_TEXT)}>{it.label}</dt>
            <dd className={cn('mt-0.5 text-[26px] font-bold leading-tight tracking-tight tabular-nums', HEADING)}>{it.value}</dd>
            <dd className={cn('mt-0.5 text-[12px]', MUTED_TEXT)}>{it.sub}</dd>
          </div>
        ))}
      </dl>
    </CenterCard>
  )
}

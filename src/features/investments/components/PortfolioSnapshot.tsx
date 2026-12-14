import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { HEADING, MUTED_TEXT } from '@/features/enrollment/enrollmentUi'
import { InfoTip } from '@/features/enrollment/flow/core/ui'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { allPlanHoldings, investedBalance, signedPct } from '@/features/portfolio/portfolioData'
import { MARKET_AS_OF } from '@/features/plan/marketData'
import { marketAsOfLabel } from '@/features/plan/planFunds'
import { ytdComparison } from '../performanceSeries'
import { useAccounts } from '@/features/portfolio/usePlanAccount'

/**
 * The Total Balance, under the Your Investment Portfolio title: the same figure the dashboard shows, across every plan
 * the participant holds. The figures behind it (invested, gain, this year's return and how it compares with the S&P 500,
 * as the Portfolio Performance chart shows them) open in a tooltip from the info icon, so the card stays short.
 */
function PortfolioSnapshot() {
  const { t, i18n } = useTranslation()
  const totalBalance = useAccounts().balance
  const election = useElectionsStore((s) => s.investment)
  // The same funds as the table below, so invested and gain match its All Plans total row, and the return matches
  // the Total bar in Asset Class Performance
  const holdings = allPlanHoldings(election)
  const totalInvested = holdings.reduce((sum, h) => sum + investedBalance(h), 0)
  const totalGain = totalBalance - totalInvested
  const gainPercent = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0
  // This year's return and how far it is ahead of or behind the S&P 500: the same figures as the YTD view of the
  // Portfolio Performance chart
  const { portfolio: annualReturn, gap: vsSp } = ytdComparison(holdings)

  // The market close the returns are as of, and the start of that year, in the participant's language
  const { asOf, since } = useMemo(() => {
    const locale = getAppDateLocale()
    return {
      asOf: marketAsOfLabel(locale, 'long'),
      since: new Date(Number(MARKET_AS_OF.slice(0, 4)), 0, 1).toLocaleDateString(locale, { month: 'short', year: 'numeric' }),
    }
  }, [i18n.language])
  const up = annualReturn >= 0

  const stats = [
    { label: t('investments.snapshot_invested'), value: `$${totalInvested.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, detail: t('investments.snapshot_invested_detail'), up: false },
    { label: t('investments.snapshot_gain'), value: `${totalGain >= 0 ? '+' : '−'}$${Math.abs(totalGain).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, detail: t('investments.snapshot_gain_detail', { pct: signedPct(gainPercent) }), up: totalGain >= 0 },
    { label: t('investments.snapshot_annual_return'), value: `${annualReturn >= 0 ? '+' : ''}${annualReturn}%`, detail: t('investments.snapshot_since', { date: since }), up: annualReturn >= 0 },
    { label: t('investments.snapshot_vs_sp'), value: `${vsSp >= 0 ? '+' : ''}${vsSp}%`, detail: t(vsSp >= 0 ? 'investments.snapshot_vs_sp_detail' : 'investments.snapshot_vs_sp_behind'), up: vsSp >= 0 },
  ]

  // The four figures as a small list on the tooltip's dark surface; gains in a green that reads on it
  const details = (
    <span className="block">
      <span className="block font-semibold">{t('investments.snapshot_title')}</span>
      <span className="block opacity-75">{t('investments.snapshot_as_of', { date: asOf })}</span>
      <span className="mt-2 block space-y-2 border-t border-white/15 pt-2">
        {stats.map((s) => (
          <span key={s.label} className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block">{s.label}</span>
              <span className="block opacity-75">{s.detail}</span>
            </span>
            <span className={cn('shrink-0 font-semibold tabular-nums', s.up && 'text-emerald-300')}>{s.value}</span>
          </span>
        ))}
      </span>
    </span>
  )

  return (
    <div>
      <p className={cn('flex items-center gap-1 text-[12px] font-semibold uppercase tracking-wide', MUTED_TEXT)}>
        {t('investments.snapshot_total_balance')}
        <InfoTip side="bottom" wide label={t('investments.snapshot_tip_label')} text={details} />
      </p>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className={cn('text-[32px] font-bold leading-tight tracking-tight tabular-nums sm:text-[36px]', HEADING)}>
          ${Math.floor(totalBalance).toLocaleString()}
          <span className="text-lg font-normal text-slate-400 dark:text-slate-500">.{(totalBalance % 1).toFixed(2).slice(2)}</span>
        </p>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
            up ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
          )}
        >
          {up ? <TrendingUp className="h-3 w-3" aria-hidden /> : <TrendingDown className="h-3 w-3" aria-hidden />}
          {t('investments.snapshot_ytd', { pct: signedPct(annualReturn) })}
        </span>
      </div>
    </div>
  )
}

export default PortfolioSnapshot

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { HEADING } from '@/features/enrollment/enrollmentUi'
import { InfoTip } from '@/features/enrollment/flow/core/ui'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { allPlanHoldings, investedBalance, signedPct } from '@/features/portfolio/portfolioData'
import { MARKET_AS_OF } from '@/features/plan/marketData'
import { marketAsOfLabel } from '@/features/plan/planFunds'
import { ytdComparison } from '../performanceSeries'
import { EYEBROW } from '../invStyles'
import { useAccounts } from '@/features/portfolio/usePlanAccount'

/**
 * The Total Balance, under the Your Investment Portfolio title: the same figure the dashboard shows, across every plan
 * the participant holds. The figures behind it (invested, gain and this year's return,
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
  // This year's return: the same figure as the YTD view of the
  // Portfolio Performance chart
  const { portfolio: annualReturn } = ytdComparison(holdings)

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
  ]

  // Gains in green and losses in red, each dark enough to read on the banner in both themes
  const GAIN = 'text-[#0A7A17] dark:text-[#95F5B6]'
  const LOSS = 'text-red-700 dark:text-red-300'
  const money = (n: number) => `$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  // The two supporting figures, on one quiet line under the balance; they match the Investments table's total row
  const figures = [
    { label: t('investments.snapshot_invested_balance'), value: money(totalInvested) },
    { label: t('investments.snapshot_gain_loss'), value: `${totalGain >= 0 ? '+' : '−'}${money(totalGain)}`, tone: totalGain >= 0 ? GAIN : LOSS },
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

  // Three levels: the balance with this year's return beside it, then the two supporting figures on one quiet line
  return (
    <div>
      <p className={EYEBROW}>
        {t('investments.snapshot_total_balance')}
        <InfoTip side="bottom" wide label={t('investments.snapshot_tip_label')} text={details} />
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className={cn('text-[30px] font-bold leading-none tracking-tight tabular-nums sm:text-[34px]', HEADING)}>
          ${Math.floor(totalBalance).toLocaleString()}
          <span className="text-[16px] font-semibold text-slate-600 sm:text-[18px] dark:text-[#C6C8E2]">.{(totalBalance % 1).toFixed(2).slice(2)}</span>
        </p>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-bold tabular-nums',
            up ? 'bg-[#D9F3E7] text-[#0A7A17] dark:bg-[#1C453D] dark:text-[#95F5B6]' : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200',
          )}
        >
          {up ? <ArrowUp className="h-3 w-3" strokeWidth={2.75} aria-hidden /> : <ArrowDown className="h-3 w-3" strokeWidth={2.75} aria-hidden />}
          {t('investments.snapshot_ytd', { pct: signedPct(annualReturn) })}
        </span>
      </div>
      <dl className="mt-2.5 flex flex-col gap-y-1 text-[14px] sm:flex-row sm:flex-wrap sm:items-baseline">
        {figures.map((f, i) => (
          <div key={f.label} className={cn('flex items-baseline gap-1.5', i > 0 && 'sm:ml-4 sm:border-l sm:border-[#D3D5EC] sm:pl-4 sm:dark:border-white/15')}>
            <dt className="text-slate-600 dark:text-[#BFC2DE]">{f.label}</dt>
            <dd className={cn('font-semibold tabular-nums', f.tone ?? HEADING)}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default PortfolioSnapshot

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { TrendingUp, ArrowUpRight, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { HEADING, MUTED_TEXT } from '@/features/enrollment/enrollmentUi'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'

/** Balance and the four figures behind it, on the page's flat card */
function PortfolioSnapshot() {
  const { t, i18n } = useTranslation()
  const totalBalance = 287450.82
  const totalInvested = 239220.0
  const totalGain = totalBalance - totalInvested
  const gainPercent = ((totalGain / totalInvested) * 100).toFixed(1)
  const annualReturn = 12.4
  const spComparison = 1.2

  const asOf = useMemo(() => {
    const d = new Date(2026, 2, 16)
    return d.toLocaleDateString(getAppDateLocale(), { month: 'long', day: 'numeric', year: 'numeric' })
  }, [i18n.language])

  const stats = [
    { label: t('investments.snapshot_invested'), value: `$${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 0 })}`, detail: t('investments.snapshot_invested_detail'), up: false },
    { label: t('investments.snapshot_gain'), value: `+$${totalGain.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, detail: t('investments.snapshot_gain_detail', { pct: gainPercent }), up: true },
    { label: t('investments.snapshot_annual_return'), value: `+${annualReturn}%`, detail: t('investments.snapshot_since'), up: true },
    { label: t('investments.snapshot_vs_sp'), value: `+${spComparison}%`, detail: t('investments.snapshot_vs_sp_detail'), up: true },
  ]

  return (
    <CenterCard className="h-full">
      <CenterCardHeader Icon={BarChart3} title={t('investments.snapshot_title')} right={<span className={cn('text-[12px]', MUTED_TEXT)}>{t('investments.snapshot_as_of', { date: asOf })}</span>} />

      <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
      <div className="shrink-0">
      <p className={cn('text-[12px] font-semibold uppercase tracking-wide', MUTED_TEXT)}>{t('investments.snapshot_total_balance')}</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-3">
        <p className={cn('text-4xl font-bold tracking-tight tabular-nums sm:text-[44px]', HEADING)}>
          ${Math.floor(totalBalance).toLocaleString()}
          <span className="text-xl font-normal text-slate-400 dark:text-slate-500">.{(totalBalance % 1).toFixed(2).slice(2)}</span>
        </p>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
          <TrendingUp className="h-3 w-3" aria-hidden />
          {t('investments.snapshot_ytd', { pct: annualReturn })}
        </span>
      </div>
      </div>

      {/* Four figures in one row with hairlines between, no boxes inside the card; beside the balance on wide screens */}
      <dl className="mt-4 grid grid-cols-2 gap-y-4 border-t border-slate-900/[0.08] pt-4 sm:grid-cols-4 sm:divide-x sm:divide-slate-900/[0.08] lg:mt-0 lg:min-w-0 lg:flex-1 lg:border-t-0 lg:pt-0 dark:border-white/10 sm:dark:divide-white/10">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 pr-3 sm:px-5 sm:first:pl-0 sm:last:pr-0">
            <dt className={cn('text-[12px] font-medium', MUTED_TEXT)}>{s.label}</dt>
            <dd className={cn('mt-0.5 flex items-center gap-1 text-[20px] font-bold tracking-tight tabular-nums', s.up ? 'text-emerald-700 dark:text-emerald-300' : HEADING)}>
              {s.up && <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />}
              {s.value}
            </dd>
            <dd className={cn('mt-0.5 text-[12px]', MUTED_TEXT)}>{s.detail}</dd>
          </div>
        ))}
      </dl>
      </div>
    </CenterCard>
  )
}

export default PortfolioSnapshot

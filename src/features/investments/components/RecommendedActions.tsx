import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, RefreshCw, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING } from '@/features/enrollment/enrollmentUi'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { SECTION_SUB } from '../invStyles'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useRetirementProjection } from '@/features/retirement/useRetirementProjection'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { currentMix } from '@/features/transactions/tx/rebalance/rebalanceData'

/** Each suggestion and where its flow lives */
const ACTIONS = [
  { id: 'rebalance', Icon: RefreshCw, to: '/transactions/rebalance' },
  { id: 'contrib', Icon: TrendingUp, to: '/enrollment/manage' },
  { id: 'risk', Icon: ShieldAlert, to: '/enrollment/manage' },
] as const

/**
 * A short list of next steps, one row each like the Transaction Center's: a soft icon, what to do, why, and what it
 * could add. The whole row opens that flow, so no row needs a coloured button of its own.
 */
function RecommendedActions() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const locale = getAppDateLocale()
  // Saving 2% more: the same projection as the dashboard and the Retirement Planning card's +2% tab
  const p = useRetirementProjection()
  const rate = p.data.contributionPercent
  const added = Math.max(0, p.outcome({ ratePercent: rate + 2 }).balance - p.current.balance)
  // How far the furthest fund sits from its target today: the drift the Rebalance flow shows, fund by fund
  const investment = useElectionsStore((s) => s.investment)
  const mix = currentMix(investment)
  const tickers = new Set([...mix.rows.map((r) => r.ticker), ...Object.keys(mix.election)])
  const drift = Math.round(Math.max(0, ...[...tickers].map((tk) => Math.abs((mix.rows.find((r) => r.ticker === tk)?.currentPct ?? 0) - (mix.election[tk] ?? 0)))))
  const vars = {
    drift,
    from: rate,
    to: rate + 2,
    age: p.personalization.retirementAge,
    amount: `$${(Math.round(added / 1000) * 1000).toLocaleString(locale)}`,
    short: `$${Math.round(added / 1000).toLocaleString(locale)}K`,
  }

  return (
    <CenterCard noPadding className="flex h-full flex-col overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <CenterCardHeader Icon={Sparkles} title={t('investments.reco_section_title')} />
        <p className={SECTION_SUB}>{t('investments.reco_section_subtitle')}</p>
      </div>
      <ul className="flex flex-1 flex-col divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-white/10 dark:border-white/10">
        {ACTIONS.map(({ id, Icon, to }) => (
          <li key={id} className="flex flex-1">
            <button
              type="button"
              onClick={() => navigate(to)}
              className="group flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-slate-900/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-6 dark:hover:bg-white/5"
            >
              <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[14px] font-bold', HEADING)}>{t(`investments.reco_${id}_title`)}</span>
                <span className={cn('mt-0.5 block text-[13px] leading-snug', BODY_TEXT)}>{t(`investments.reco_${id}_desc`, vars)}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] font-semibold">
                  <span className="text-emerald-700 dark:text-emerald-300">{t(`investments.reco_${id}_improve`, vars)}</span>
                  <span className="text-primary dark:text-blue-300">{t(`investments.reco_${id}_cta`)}</span>
                </span>
              </span>
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </button>
          </li>
        ))}
      </ul>
    </CenterCard>
  )
}

export default RecommendedActions

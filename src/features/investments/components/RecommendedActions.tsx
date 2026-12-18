import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, RefreshCw, ShieldAlert, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING } from '@/features/enrollment/enrollmentUi'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { InvHeader, Tag } from '../invUi'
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
 * A short list of next steps: a quiet icon tile, what to do, why, what it could add and where it leads. The whole item
 * opens that flow, so none needs a coloured button of its own. The card spans the page, so from 1024px the three sit
 * side by side with a rule between them; smaller screens stack them.
 */
function RecommendedActions() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const locale = getAppDateLocale()
  // Saving 2% more: the same projection as the dashboard and Manage Plan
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
      <InvHeader title={t('investments.reco_section_title')} sub={t('investments.reco_section_subtitle')} className="mb-3 px-5 pt-5 sm:px-6 sm:pt-6" />
      <ul className="flex flex-1 flex-col px-2 pb-2 sm:px-3 sm:pb-3 lg:grid lg:grid-cols-3">
        {ACTIONS.map(({ id, Icon, to }, i) => (
          <li key={id} className={cn('flex flex-1', i > 0 && 'border-t border-slate-200/70 lg:border-l lg:border-t-0 dark:border-white/10')}>
            <button
              type="button"
              onClick={() => navigate(to)}
              className="group flex w-full items-start gap-3.5 rounded-xl px-3 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary dark:hover:bg-white/[0.04]"
            >
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/[0.07] dark:text-slate-200">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[14.5px] font-semibold', HEADING)}>{t(`investments.reco_${id}_title`)}</span>
                <span className={cn('mt-0.5 block text-[13px] leading-snug', BODY_TEXT)}>{t(`investments.reco_${id}_desc`, vars)}</span>
                <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Tag tone="good">{t(`investments.reco_${id}_improve`, vars)}</Tag>
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary dark:text-blue-300">
                    {t(`investments.reco_${id}_cta`)}
                    <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </CenterCard>
  )
}

export default RecommendedActions

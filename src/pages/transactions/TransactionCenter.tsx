import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowLeftRight, Compass, LineChart, MessageCircle, PiggyBank, Scale, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useTrackedTransactions } from '@/features/transactions/tracking/useTrackedTransactions'
import { useTxFlowStore } from '@/features/transactions/tx/txFlowStore'
import { ActionRow, CenterCard, CenterCardHeader, StatusPill } from '@/features/transactions/tx/center/centerParts'
import { CenterHero } from '@/features/transactions/tx/center/PlanStrip'
import { YourRequests } from '@/features/transactions/tx/center/YourRequests'
import { TakeMoneyOut } from '@/features/transactions/tx/center/TakeMoneyOut'
import { TxHistory } from '@/features/transactions/tx/center/TxHistory'

/**
 * The Transaction Center, built around what the participant wants to do: take money out, manage investments, bring
 * money in. The title and balances sit on the dashboard's blue wash, with loan and withdrawal straight under them;
 * requests on their way and drafts follow when there are any; one history at the bottom.
 * Cards are flat like the pre-enrollment dashboard's, and the page has one solid blue button, Create a Request, which
 * opens a menu of every request; the rest are white secondary buttons, soft selected pills or links.
 * Every figure comes from `tx/txData.ts`, the same source the flows start from.
 */
export default function TransactionCenter() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const tracked = useTrackedTransactions()
  const draftCount = useTxFlowStore((s) => Object.keys(s.drafts).length)
  const hasRequests = tracked.length + draftCount > 0
  const rolloverOpen = tracked.some(({ tx, timeline }) => tx.type === 'rollover' && !timeline.complete)

  return (
    <div className="transactions-page w-full min-w-0" data-page="transaction-center">
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Title, Create a Request and balances on the dashboard's blue wash; raised so its menu opens over the cards below */}
          <div className="relative z-20 lg:col-span-12">
            <CenterHero />
          </div>

          {/* Loan and withdrawal come first: the most asked-for actions */}
          <div className="lg:col-span-12">
            <TakeMoneyOut />
          </div>

          {hasRequests && (
            <div className="lg:col-span-12">
              <YourRequests />
            </div>
          )}

          <CenterCard tone="blue" noPadding className="overflow-hidden lg:col-span-7">
            <CenterCardHeader Icon={LineChart} title={t('tx.center.invest_title')} className="mb-0 px-5 pb-3 pt-5 sm:px-6 sm:pt-6" />
            <div className="divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-white/10 dark:border-white/10">
              <ActionRow Icon={ArrowLeftRight} title={t('tx.center.transfer_title')} line={t('tx.center.transfer_line')} onClick={() => navigate('/transactions/transfer')} />
              <ActionRow Icon={Scale} title={t('tx.center.rebalance_title')} line={t('tx.center.rebalance_line')} onClick={() => navigate('/transactions/rebalance')} />
            </div>
          </CenterCard>

          <CenterCard tone="warm" noPadding className="flex flex-col overflow-hidden lg:col-span-5">
            <CenterCardHeader Icon={ArrowDownToLine} title={t('tx.center.in_title')} className="mb-0 px-5 pb-3 pt-5 sm:px-6 sm:pt-6" />
            <div className="flex-1 divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-white/10 dark:border-white/10">
              <ActionRow
                Icon={ArrowDownToLine}
                title={t('tx.center.rollover_title')}
                line={t('tx.center.rollover_line')}
                aside={rolloverOpen ? <StatusPill tone="blue">{t('tx.center.one_in_progress')}</StatusPill> : undefined}
                onClick={() => navigate('/transactions/rollover')}
              />
              <ActionRow Icon={PiggyBank} title={t('tx.center.contrib_title')} line={t('tx.center.contrib_line')} onClick={() => navigate('/enrollment/manage')} />
            </div>
          </CenterCard>

          <div className="lg:col-span-12">
            <TxHistory />
          </div>

          {/* Retirement outlook and guidance, one line each */}
          <CenterCard className="lg:col-span-12" noPadding>
            <ul className="divide-y divide-slate-200/80 dark:divide-white/10">
              <GuideLine Icon={TrendingUp} text={t('tx.center.outlook_line')} link={t('tx.center.outlook_link')} to="/retirement-goal" />
              <GuideLine Icon={MessageCircle} text={t('tx.center.guidance_line')} link={t('tx.center.talk_advisor')} to="/advisor" />
            </ul>
          </CenterCard>
        </div>
      </div>
    </div>
  )
}

function GuideLine({ Icon, text, link, to }: { Icon: typeof Compass; text: string; link: string; to: string }) {
  return (
    <li className="flex items-start gap-3 px-5 py-3.5 sm:items-center sm:px-6">
      <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0 dark:text-blue-300" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className={cn('text-[14px]', BODY_TEXT)}>{text}</span>
        <Link to={to} className={cn(TEXT_LINK, 'shrink-0 text-[14px]')}>
          {link}
        </Link>
      </div>
    </li>
  )
}

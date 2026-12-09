import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ListChecks } from 'lucide-react'
import { cn } from '@/lib/cn'
import { LOAN_TOPICS } from '@/features/support/serviceCatalog'
import { ActionRow, CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { CenterHero } from '@/features/transactions/tx/center/PlanStrip'
import { TakeMoneyOut } from '@/features/transactions/tx/center/TakeMoneyOut'
import { TOPIC_ICONS } from '@/features/transactions/tx/loanTopicIcons'

/**
 * Loans and Withdrawals, a page of its own beside the Transaction Center (it has its own place in the nav bar):
 * everything about borrowing from the plan or taking money out, laid out up front rather than in a menu.
 * The balances first, then taking a loan or making a withdrawal with how much is available (the same section and
 * figures the flows start from), then what people ask for once they have one, each opening a service request with
 * the topic filled in.
 */
export default function LoansWithdrawalsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div className="w-full min-w-0" data-page="loans-withdrawals">
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <div className="grid grid-cols-1 gap-5">
          <CenterHero title={t('tx.center.lw_title')} subtitle={t('tx.center.lw_subtitle')} />

          <TakeMoneyOut />

          {/* Already have one: six requests in two columns on wide screens, one list on phones */}
          <CenterCard noPadding className="overflow-hidden">
            <CenterCardHeader Icon={ListChecks} title={t('tx.center.menu_have')} className="mb-0 px-5 pb-3 pt-5 sm:px-6 sm:pt-6" />
            <div className="grid border-t border-slate-200/80 lg:grid-cols-2 dark:border-white/10">
              {LOAN_TOPICS.map((topic, i) => (
                <div
                  key={topic}
                  className={cn(
                    i > 0 && 'border-t border-slate-200/80 dark:border-white/10',
                    i === 1 && 'lg:border-t-0',
                    i % 2 === 1 && 'lg:border-l',
                  )}
                >
                  <ActionRow
                    Icon={TOPIC_ICONS[topic]}
                    title={t(`support.topic.${topic}`)}
                    line={t(`tx.center.lw_line_${topic}`)}
                    onClick={() => navigate(`/service-requests?new=1&topic=${topic}`)}
                  />
                </div>
              ))}
            </div>
          </CenterCard>
        </div>
      </div>
    </div>
  )
}

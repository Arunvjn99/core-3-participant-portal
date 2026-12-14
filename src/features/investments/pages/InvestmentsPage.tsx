import { useMemo, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { getAppDateLocale } from '@/lib/dateLocale'
import { PlanFundsTable } from '@/features/plan/PlanFundsTable'
import { AssetClassPerformance } from '@/features/portfolio/AssetClassPerformance'
import { PortfolioInvestmentsTable } from '@/features/portfolio/PortfolioInvestmentsTable'
import { SdbPanel } from '@/features/portfolio/SdbPanel'
import PortfolioHero from '../components/PortfolioHero'
import PortfolioSnapshot from '../components/PortfolioSnapshot'
import PortfolioPerformance from '../components/PortfolioPerformance'
import RetirementPlanning from '../components/RetirementPlanning'
import RecommendedActions from '../components/RecommendedActions'
import { Landmark } from 'lucide-react'
import { toggleChip } from '@/features/transactions/tx/txStyles'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { SECTION_SUB } from '../invStyles'

const TABS = ['portfolio', 'plan', 'sdb'] as const
type Tab = (typeof TABS)[number]

export default function InvestmentsPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : 'portfolio'

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (step === undefined) return
    e.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    setParams(next === 'portfolio' ? {} : { tab: next }, { replace: true })
    document.getElementById(`inv-tab-${next}`)?.focus()
  }

  const updatedLabel = useMemo(() => {
    const date = new Date()
    const formatted = date.toLocaleDateString(getAppDateLocale(), { month: 'short', day: 'numeric', year: 'numeric' })
    return t('investments.page_updated', { date: formatted })
  }, [t, i18n.language])

  return (
    <div className="min-h-screen">
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <div className="mb-4">
          {/* Title, the balance right under it (its details in a tooltip), then how the money is spread with the mix as
              a pie. It sits above the tabs, so it stays in view on every tab */}
          <PortfolioHero updated={updatedLabel} snapshot={<PortfolioSnapshot />} />

          {/* Tabs as the page's soft chips: Tab reaches the open one, arrows move between them */}
          <div role="tablist" aria-label={t('investments.page_heading')} onKeyDown={onTabKey} className="mt-4 flex flex-wrap gap-2">
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`inv-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="inv-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setParams(id === 'portfolio' ? {} : { tab: id }, { replace: true })}
                className={cn(toggleChip(tab === id), 'min-h-10 px-4 text-[14px]')}
              >
                {t(`portfolio.tab_${id}`)}
              </button>
            ))}
          </div>
        </div>

        <div id="inv-panel" role="tabpanel" aria-labelledby={`inv-tab-${tab}`}>
          {/* Wide screens pair cards that belong together; phones keep one column in the same order */}
          {tab === 'portfolio' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* How the portfolio has done comes first; each asset class's returns sit lower down */}
              <div className="min-w-0 lg:col-span-7">
                <PortfolioPerformance />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <RecommendedActions />
              </div>
              <div className="min-w-0 lg:col-span-12">
                <PortfolioInvestmentsTable />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <AssetClassPerformance />
              </div>
              <div className="min-w-0 lg:col-span-7">
                <RetirementPlanning />
              </div>
            </div>
          )}
          {tab === 'plan' && (
            <CenterCard>
              <CenterCardHeader Icon={Landmark} title={t('plan.inv.plan_investments')} />
              <p className={SECTION_SUB}>{t('portfolio.plan_tab_sub')}</p>
              <PlanFundsTable showHeading={false} />
            </CenterCard>
          )}
          {tab === 'sdb' && <SdbPanel />}
        </div>
      </div>
    </div>
  )
}

export { InvestmentsPage }

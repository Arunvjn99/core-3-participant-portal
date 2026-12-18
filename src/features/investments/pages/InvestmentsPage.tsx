import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { PlanFundsTable } from '@/features/plan/PlanFundsTable'
import { AssetClassPerformance } from '@/features/portfolio/AssetClassPerformance'
import { PortfolioInvestmentsTable } from '@/features/portfolio/PortfolioInvestmentsTable'
import { SdbPanel } from '@/features/portfolio/SdbPanel'
import PortfolioHero from '../components/PortfolioHero'
import PortfolioSnapshot from '../components/PortfolioSnapshot'
import RecommendedActions from '../components/RecommendedActions'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { InvHeader } from '../invUi'

const TABS = ['portfolio', 'plan', 'sdb'] as const
type Tab = (typeof TABS)[number]

export default function InvestmentsPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : 'portfolio'

  // On a phone the three tabs are wider than the screen: keep the chosen one in view
  const tabsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = tabsRef.current
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !el) return
    const fit = () => {
      const a = list.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      if (b.left < a.left) list.scrollLeft -= a.left - b.left
      else if (b.right > a.right) list.scrollLeft += b.right - a.right
    }
    // Measure again when the web font lands and the labels widen
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    ro.observe(list)
    return () => ro.disconnect()
  }, [tab])

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (step === undefined) return
    e.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    setParams(next === 'portfolio' ? {} : { tab: next }, { replace: true })
    document.getElementById(`inv-tab-${next}`)?.focus()
  }


  return (
    <div className="min-h-screen">
      <div className="w-full pb-6 pt-2 lg:pt-3">
        <div className="mb-4">
          {/* Title, the balance right under it (its details in a tooltip), then how the money is spread with the mix as
              a pie. It sits above the tabs, so it stays in view on every tab */}
          <PortfolioHero snapshot={<PortfolioSnapshot />} />

          {/* What to do next, right under the balance and above the tabs, so it's in view whichever tab is open */}
          <div className="mt-5">
            <RecommendedActions />
          </div>

          {/* Underlined tabs on a hairline, as CORE 2.0 has them: Tab reaches the open one, arrows move between them */}
          <div ref={tabsRef} role="tablist" aria-label={t('investments.page_heading')} onKeyDown={onTabKey} className="mt-5 flex gap-6 overflow-x-auto border-b border-slate-200 sm:gap-8 dark:border-white/10">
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
                className={cn(
                  'relative -mb-px shrink-0 whitespace-nowrap border-b-2 pb-3 pt-1 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-transparent',
                  tab === id
                    ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-300 dark:hover:border-white/25 dark:hover:text-white',
                )}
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
              {/* CORE 2.0's portfolio: how each asset class has done, with its summary, then the funds held */}
              <div className="min-w-0 lg:col-span-12">
                <AssetClassPerformance />
              </div>
              <div className="min-w-0 lg:col-span-12">
                <PortfolioInvestmentsTable />
              </div>
            </div>
          )}
          {tab === 'plan' && (
            <CenterCard>
              <InvHeader title={t('plan.inv.plan_investments')} sub={t('portfolio.plan_tab_sub')} />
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

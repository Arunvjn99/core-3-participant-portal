import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { Shield, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { usePlanAccount } from '@/features/portfolio/usePlanAccount'
import { SECOND_PLAN_ID, monthChange, secondPlanAccount, signedPct, type PlanAccount } from '@/features/portfolio/portfolioData'
import { SECOND_PLAN, useSecondPlan } from '@/features/plan/secondPlan'

type PlanStatus = 'enrolled' | 'eligible' | 'ineligible' | 'opted_out'
type FilterTab = 'all' | PlanStatus

type PlanId = 'roth-401k' | '457b' | 'roth-ira' | '403b'

interface Plan {
  id: PlanId
  planId: string
  status: PlanStatus
  balance?: number
  /** What of the balance is theirs to keep if they left today */
  vested?: number
}

const PLANS_BASE: Plan[] = [
  // The plan they're enrolled in: its ID and balance come from the account the dashboard shows
  {
    id: 'roth-401k',
    planId: '',
    status: 'enrolled',
  },
  {
    id: 'roth-ira',
    planId: 'PLAN-ROTH-IRA-001',
    status: 'eligible',
  },
  {
    id: '403b',
    planId: 'PLAN-403B-001',
    status: 'ineligible',
  },
]

/** Whole dollars, written the way the dashboard writes its Total Balance */
function formatCurrency(amount: number, locale: string) {
  return `$${Math.round(amount).toLocaleString(locale)}`
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900'
/**
 * Plan tiles, one under another, all alike: the same white tile, the same type sizes and the same white button on
 * every plan you can act on (a plan you can't join yet has a text link), with the status in its own colour, so no plan shouts louder than another. Each tile reads left to right: the plan (name, status, ID and
 * kind), one fact about it (your balance, what it offers, or why it's closed), then what you can do. From 1024px the
 * tiles share one set of columns, so the facts line up down the page and each button sits at the right edge. Flat, a 1px ring, no shadows.
 */
const CARD = 'rounded-[18px] bg-surface-card p-5 ring-1 ring-slate-200 sm:px-6 lg:col-span-3 lg:grid lg:[grid-template-columns:subgrid] lg:items-center dark:ring-white/10'
/** The label over each tile's one fact */
const FACT_LABEL: Record<PlanStatus, string> = { enrolled: 'current_balance', eligible: 'fact_benefit', opted_out: 'fact_status', ineligible: 'fact_eligibility' }

/** The dashboard's secondary button: a white pill with a chevron */
function SecondaryCta({ onClick, children, className }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('group', PILL_SECONDARY, 'gap-1.5 px-5', FOCUS, className)}>
      {children}
      <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  )
}

/** Status pill: a dot and the word, in colours that stay readable on both themes */
function StatusBadge({ status }: { status: PlanStatus }) {
  const { t } = useTranslation()
  // Each status in its own soft colour with a dot, so the three read apart at a glance; the word still says it
  const styles: Record<PlanStatus, { labelKey: string; pill: string; dot: string }> = {
    enrolled: { labelKey: 'status_enrolled', pill: 'bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/30', dot: 'bg-blue-600 dark:bg-blue-300' },
    eligible: { labelKey: 'status_eligible', pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30', dot: 'bg-emerald-600 dark:bg-emerald-300' },
    ineligible: { labelKey: 'status_ineligible', pill: 'bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/30', dot: 'bg-rose-600 dark:bg-rose-300' },
    opted_out: { labelKey: 'status_opted_out', pill: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/30', dot: 'bg-amber-600 dark:bg-amber-300' },
  }
  const s = styles[status]
  return (
    <span className={cn('mt-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset', s.pill)}>
      <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {t(`enrollment.manage_page.${s.labelKey}`)}
    </span>
  )
}

function PlanCard({
  plan,
  index,
}: {
  plan: Plan & { name: string; balanceChange?: { text: string; up: boolean }; description?: string; ineligibleReason?: string }
  index: number
}) {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const isEnrolled = plan.status === 'enrolled'
  const isEligible = plan.status === 'eligible'
  const isOptedOut = plan.status === 'opted_out'
  const titleId = `plan-${plan.id}-title`
  const vestedPct = plan.balance && plan.vested != null ? Math.round((plan.vested / plan.balance) * 100) : null
  const fact = isEnrolled ? null : isEligible ? plan.description : isOptedOut ? t('enrollment.manage_page.opted_out_message') : plan.ineligibleReason
  const action = isEnrolled
    ? { label: t('enrollment.manage_page.manage_plan'), to: plan.id === '457b' ? '/enrollment/quick' : `/enrollment/manage/${plan.id}` }
    : isEligible
      ? { label: t('enrollment.manage_page.start_enrolment'), to: plan.id === '457b' ? '/enrollment/quick' : '/enrollment/plan' }
      : isOptedOut
        ? { label: t('enrollment.manage_page.reenroll'), to: '/enrollment/quick' }
        : { label: t('enrollment.manage_page.provide_in_advance'), to: '/enrollment/plan', tertiary: true }

  return (
    <motion.article
      aria-labelledby={titleId}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reduce ? 0 : index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={CARD}
    >
      {/* The plan: name and status, then its ID and kind */}
      <div className="min-w-0">
        {/* The status stays on the name's first line; a long name wraps under itself instead of pushing it down */}
        <div className="flex items-start gap-2.5">
          <h2 id={titleId} className="min-w-0 text-[16px] font-semibold leading-snug text-text-primary">
            {plan.name}
          </h2>
          <StatusBadge status={plan.status} />
        </div>
        <p className="mt-1 text-[13px] text-slate-600 tabular-nums dark:text-slate-300">
          {t('enrollment.manage_page.plan_id', { id: plan.planId })} · {t(`enrollment.manage_page.type_${plan.id}`)}
        </p>
      </div>

      {/* One fact, under a label: the balance and how much is vested, or what the plan offers, or why it's closed */}
      <div className="mt-4 min-w-0 lg:mt-0">
        <p className="text-[13px] text-slate-600 dark:text-slate-300">{t(`enrollment.manage_page.${FACT_LABEL[plan.status]}`)}</p>
        {isEnrolled && plan.balance != null ? (
          <p className="mt-0.5 text-[14px] text-text-primary tabular-nums">
            <span className="font-semibold">{formatCurrency(plan.balance, locale)}</span>
            {vestedPct != null && <span className="text-slate-600 dark:text-slate-300">{` · ${t('enrollment.manage_page.vested')} ${vestedPct}%`}</span>}
          </p>
        ) : (
          <p className="mt-0.5 max-w-[60ch] text-[14px] leading-relaxed text-text-primary">{fact}</p>
        )}
      </div>

      {/* The button is as wide as its label, at the tile's right edge from 1024px */}
      <div className="mt-4 lg:mt-0 lg:justify-self-end">
        {/* A plan you can't join yet gets a plain text link: it's an option, not the next step */}
        {'tertiary' in action ? (
          <button type="button" onClick={() => navigate(action.to)} className={`group inline-flex min-h-10 items-center gap-1 rounded-md text-[14px] font-semibold text-primary underline-offset-2 hover:underline dark:text-blue-300 ${FOCUS}`}>
            {action.label}
            <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </button>
        ) : (
          <SecondaryCta className="h-10 px-4 text-[14px]" onClick={() => navigate(action.to)}>
            {action.label}
          </SecondaryCta>
        )}
      </div>
    </motion.article>
  )
}

export default function EnrollmentManagement() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<FilterTab>('all')
  const optedOut = useElectionsStore((st) => st.optedOut)
  // Plan names carry the employer's name, the same way the dashboard and enrollment name the plan
  const employer = useProfileStore((st) => st.employment.employer)
  const account = usePlanAccount()
  const election = useElectionsStore((st) => st.investment)
  // A second plan they're offered: enrolled with its balance, or eligible to join
  const second = useSecondPlan()

  const plans = useMemo(() => {
    // How a plan's funds moved over the past month: the same 1M figure as the Investments page
    const planMonthChange = (plan: PlanAccount | null) => {
      if (!plan) return undefined
      const pct = monthChange(election, plan)
      return { text: t('enrollment.manage_page.plans.roth-401k.balance_change', { pct: signedPct(pct) }), up: pct >= 0 }
    }
    return [
      ...PLANS_BASE.map((p) => ({
        ...p,
        ...(p.id === 'roth-401k' && { planId: account.planId, balance: account.balance, vested: account.vested }),
        status: (p.id === 'roth-401k' && optedOut ? 'opted_out' : p.status) as PlanStatus,
        name: t(`enrollment.manage_page.plans.${p.id}.name`, { employer }),
        balanceChange:
          p.id === 'roth-401k' ? planMonthChange(account) : undefined,
        description: p.status === 'eligible' ? t(`enrollment.manage_page.plans.${p.id}.description`) : undefined,
        ineligibleReason: p.status === 'ineligible' ? t(`enrollment.manage_page.plans.${p.id}.ineligible`) : undefined,
      })),
      ...(second
        ? [{
            id: '457b' as const,
            planId: SECOND_PLAN_ID,
            status: (second.enrolled ? 'enrolled' : 'eligible') as PlanStatus,
            balance: second.enrolled ? (second.balance ?? 0) : undefined,
            vested: second.enrolled ? (second.balance ?? 0) : undefined,
            name: t('plan2.name', { employer }),
            balanceChange: second.enrolled ? planMonthChange(secondPlanAccount()) : undefined,
            description: second.enrolled ? undefined : t('plan2.body', { limit: formatCurrency(SECOND_PLAN.limit, getAppDateLocale()) }),
            ineligibleReason: undefined,
          }]
        : []),
    ]
  }, [t, optedOut, employer, account, second, election])

  const filtered = filter === 'all' ? plans : plans.filter((p) => p.status === filter)
  // One solid blue button on screen: the first card shown that you can enroll or re-enroll in

  const counts: Record<FilterTab, number> = {
    all: plans.length,
    enrolled: plans.filter((p) => p.status === 'enrolled').length,
    eligible: plans.filter((p) => p.status === 'eligible').length,
    ineligible: plans.filter((p) => p.status === 'ineligible').length,
    opted_out: plans.filter((p) => p.status === 'opted_out').length,
  }

  const filterTabs: { key: FilterTab; labelKey: string }[] = [
    { key: 'all', labelKey: 'tab_all' },
    { key: 'enrolled', labelKey: 'tab_enrolled' },
    { key: 'eligible', labelKey: 'tab_eligible' },
    { key: 'ineligible', labelKey: 'tab_ineligible' },
    ...(optedOut ? [{ key: 'opted_out' as const, labelKey: 'tab_opted_out' }] : []),
  ]

  return (
    <div className="w-full pb-6 pt-2 lg:pb-7 lg:pt-3">
      {/* Page title in the dashboard's type: plain on the page, no card */}
      <header className="mb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-primary ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/20" aria-hidden>
            <Shield className="h-5 w-5" />
          </span>
          <h1 className="text-[28px] font-bold leading-tight text-[#0B1533] dark:text-white">{t('enrollment.manage_page.title')}</h1>
        </div>
        <p className="mt-1 text-[15px] leading-snug text-text-secondary">{t('enrollment.manage_page.subtitle')}</p>
      </header>

      {/* Filters: toggle buttons that say which one is on; the row scrolls sideways on narrow screens instead of wrapping */}
      <div role="group" aria-label={t('enrollment.manage_page.title')} className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {filterTabs.map((tab) => {
          const on = filter === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={on}
              onClick={() => setFilter(tab.key)}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors',
                FOCUS,
                on
                  ? 'bg-[#0B1533] text-white shadow-[0_6px_14px_-8px_rgba(11,21,51,0.5)] dark:bg-white dark:text-[#0B1533]'
                  : 'bg-surface-card text-text-secondary ring-1 ring-slate-200 hover:bg-slate-50 hover:text-text-primary dark:ring-white/15 dark:hover:bg-white/5',
              )}
            >
              {t(`enrollment.manage_page.${tab.labelKey}`)}
              <span
                className={cn(
                  'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                  on ? 'bg-white/20 text-white dark:bg-[#0B1533]/10 dark:text-[#0B1533]' : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
                )}
              >
                {counts[tab.key].toLocaleString(getAppDateLocale())}
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:gap-x-8">
        {filtered.map((plan, i) => (
          <PlanCard key={plan.id} plan={plan} index={i} />
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full flex items-center justify-center rounded-[20px] border border-dashed border-slate-300 py-16 dark:border-white/15">
            <p className="text-[14px] text-text-secondary">{t('enrollment.manage_page.empty_filter')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

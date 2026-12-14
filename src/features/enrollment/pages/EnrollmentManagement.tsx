import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { Shield, AlertCircle, CalendarClock, ChevronRight } from 'lucide-react'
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
const TEXT_LINK = `inline-flex min-h-10 items-center gap-1 rounded-md text-[14px] font-semibold text-primary underline-offset-2 hover:underline dark:text-blue-300 ${FOCUS}`
/**
 * Plan cards, one look per status so the list reads at a glance. Flat, no shadows:
 * - Enrolled: the plan you're in, a deep navy card.
 * - Eligible: a light card with a sky blue edge and a blue glow rising from the bottom, inviting you in.
 * - Opted out: a light card with an amber glow.
 * - Ineligible: a flat grey card with no glow, so it steps back.
 * Buttons follow the pre-enrollment dashboard: one solid blue pill with the chevron in a white circle (only the first
 * card you can act on gets it), white pills for the rest, and plain blue links for anything minor.
 */
const CARD = 'relative isolate flex h-full min-h-[248px] flex-col overflow-hidden rounded-[18px] p-6 sm:p-7'
const CARD_TONE: Record<PlanStatus, string> = {
  enrolled: 'bg-[#0B1533] text-white dark:bg-[#141C42] dark:ring-1 dark:ring-white/10',
  eligible: 'bg-[linear-gradient(180deg,#FFFFFF_0%,#F2F7FF_100%)] ring-1 ring-[#BFD7FB] dark:bg-surface-card dark:bg-none dark:ring-blue-400/35',
  opted_out: 'bg-[linear-gradient(180deg,#FFFFFF_0%,#FFFAF0_100%)] ring-1 ring-amber-200/80 dark:bg-surface-card dark:bg-none dark:ring-amber-400/30',
  ineligible: 'bg-slate-50 ring-1 ring-slate-200 dark:bg-white/[0.03] dark:ring-white/10',
}
/** The glow rising from the bottom edge, tinted by status; the navy and grey cards have none */
const GLOW: Partial<Record<PlanStatus, string>> = {
  eligible:
    'bg-[radial-gradient(48%_62%_at_50%_100%,#FFFFFF_0%,#FFFFFF_16%,rgba(147,197,253,0.5)_42%,rgba(219,234,254,0)_78%)] dark:bg-[radial-gradient(48%_62%_at_50%_100%,rgba(96,165,250,0.24)_0%,rgba(59,130,246,0.1)_45%,rgba(59,130,246,0)_78%)]',
  opted_out:
    'bg-[radial-gradient(48%_62%_at_50%_100%,#FFFFFF_0%,#FFFFFF_16%,rgba(253,224,138,0.5)_42%,rgba(254,243,199,0)_78%)] dark:bg-[radial-gradient(48%_62%_at_50%_100%,rgba(251,191,36,0.18)_0%,rgba(245,158,11,0.08)_45%,rgba(245,158,11,0)_78%)]',
}

/** The dashboard's primary button: solid blue pill, the chevron in a white circle at its end */
function PrimaryCta({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group inline-flex min-h-12 items-center justify-between gap-4 rounded-full bg-primary py-1.5 pl-5 pr-1.5 text-left text-[14px] font-semibold text-white shadow-[0_6px_14px_-8px_rgba(37,99,235,0.5)] transition-transform hover:scale-[1.02] active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 dark:[background-color:color-mix(in_srgb,var(--color-primary)_78%,black)]',
        FOCUS,
      )}
    >
      {children}
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-primary transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none">
        <ChevronRight className="h-4 w-4" />
      </span>
    </button>
  )
}

/** The dashboard's secondary button: a white pill with a chevron */
function SecondaryCta({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('group', PILL_SECONDARY, 'gap-1.5 px-5', FOCUS)}>
      {children}
      <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  )
}

/** Status pill: a dot and the word, in colours that stay readable on both themes and on the navy card */
function StatusBadge({ status, onDark }: { status: PlanStatus; onDark?: boolean }) {
  const { t } = useTranslation()
  const styles: Record<PlanStatus, { labelKey: string; pill: string; dot: string; darkDot: string }> = {
    enrolled: { labelKey: 'status_enrolled', pill: 'bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/30', dot: 'bg-blue-600 dark:bg-blue-300', darkDot: 'bg-blue-300' },
    eligible: { labelKey: 'status_eligible', pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30', dot: 'bg-emerald-600 dark:bg-emerald-300', darkDot: 'bg-emerald-300' },
    ineligible: { labelKey: 'status_ineligible', pill: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15', dot: 'bg-slate-500 dark:bg-slate-300', darkDot: 'bg-slate-300' },
    opted_out: { labelKey: 'status_opted_out', pill: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/30', dot: 'bg-amber-600 dark:bg-amber-300', darkDot: 'bg-amber-300' },
  }
  const s = styles[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ring-inset', onDark ? 'bg-white/10 text-white ring-white/20' : s.pill)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', onDark ? s.darkDot : s.dot)} aria-hidden />
      {t(`enrollment.manage_page.${s.labelKey}`)}
    </span>
  )
}

function PlanCard({
  plan,
  index,
  primary,
}: {
  plan: Plan & { name: string; balanceChange?: { text: string; up: boolean }; description?: string; ineligibleReason?: string }
  index: number
  /** The first card you can act on gets the page's one solid blue button */
  primary: boolean
}) {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const isEnrolled = plan.status === 'enrolled'
  const isEligible = plan.status === 'eligible'
  const isIneligible = plan.status === 'ineligible'
  const isOptedOut = plan.status === 'opted_out'
  const titleId = `plan-${plan.id}-title`
  // The plan you're in is the navy card
  const dark = isEnrolled
  const Cta = primary ? PrimaryCta : SecondaryCta

  return (
    <motion.article
      aria-labelledby={titleId}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reduce ? 0 : index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={cn(CARD, CARD_TONE[plan.status])}
    >
      {GLOW[plan.status] && <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[80%]', GLOW[plan.status])} />}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className={cn('text-[22px] font-semibold leading-tight tracking-tight', dark ? 'text-white' : isIneligible ? 'text-slate-700 dark:text-slate-300' : 'text-text-primary')}>
            {plan.name}
          </h2>
          <p className={cn('mt-1.5 text-[12px] font-medium', dark ? 'text-white/65' : 'text-slate-600 dark:text-slate-300')}>{t('enrollment.manage_page.plan_id', { id: plan.planId })}</p>
        </div>
        <StatusBadge status={plan.status} onDark={dark} />
      </div>

      {isEnrolled && plan.balance != null && (
        <>
          <div className="mt-6">
            <span className={cn('block text-[13px] font-medium', dark ? 'text-white/70' : 'text-slate-600 dark:text-slate-300')}>{t('enrollment.manage_page.current_balance')}</span>
            <span className={cn('mt-1 block text-[32px] font-bold leading-none tracking-tight tabular-nums', dark ? 'text-white' : 'text-text-primary')}>{formatCurrency(plan.balance, locale)}</span>
            {plan.balanceChange && (
              <span
                className={cn(
                  'mt-2 block text-[13px] font-semibold',
                  plan.balanceChange.up ? (dark ? 'text-emerald-300' : 'text-emerald-800 dark:text-emerald-300') : dark ? 'text-amber-300' : 'text-amber-800 dark:text-amber-300',
                )}
              >
                {plan.balanceChange.text}
              </span>
            )}
          </div>
          <div className="mt-auto pt-6">
            <SecondaryCta onClick={() => navigate(plan.id === '457b' ? '/enrollment/quick' : `/enrollment/manage/${plan.id}`)}>
              {t('enrollment.manage_page.manage_plan')}
            </SecondaryCta>
          </div>
        </>
      )}

      {isEligible && (
        <>
          <p className="mt-5 max-w-[46ch] text-[14px] leading-relaxed text-text-secondary">{plan.description}</p>
          <div className="mt-auto pt-6">
            <Cta onClick={() => navigate(plan.id === '457b' ? '/enrollment/quick' : '/enrollment/plan')}>{t('enrollment.manage_page.start_enrolment')}</Cta>
          </div>
        </>
      )}

      {isOptedOut && (
        <>
          <p className="mt-5 max-w-[46ch] text-[14px] leading-relaxed text-text-secondary">{t('enrollment.manage_page.opted_out_message')}</p>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-6">
            <Cta onClick={() => navigate('/enrollment/quick')}>{t('enrollment.manage_page.reenroll')}</Cta>
            <button type="button" onClick={() => navigate(`/enrollment/manage/${plan.id}`)} className={TEXT_LINK}>
              {t('enrollment.manage_page.manage_plan')}
            </button>
          </div>
        </>
      )}

      {isIneligible && (
        <>
          {/* The reason as one line with its icon, straight on the card */}
          <p className="mt-5 flex max-w-[52ch] items-start gap-2.5 text-[14px] leading-relaxed text-text-secondary">
            <AlertCircle className="mt-[3px] h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
            <span>{plan.ineligibleReason}</span>
          </p>
          {/* Minor for now: a plain link, like the dashboard's tertiary actions */}
          <div className="mt-auto pt-5">
            <button type="button" onClick={() => navigate('/enrollment/plan')} className={cn(TEXT_LINK, 'gap-1.5')}>
              <CalendarClock className="h-4 w-4" aria-hidden />
              {t('enrollment.manage_page.provide_in_advance')}
            </button>
          </div>
        </>
      )}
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
        ...(p.id === 'roth-401k' && { planId: account.planId, balance: account.balance }),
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
  const primaryId = filtered.find((p) => p.status === 'eligible' || p.status === 'opted_out')?.id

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

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((plan, i) => (
          <PlanCard key={plan.id} plan={plan} index={i} primary={plan.id === primaryId} />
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

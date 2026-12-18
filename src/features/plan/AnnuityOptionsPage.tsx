import { useId } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, CircleHelp, ExternalLink, Info, Sunrise } from 'lucide-react'
import { AnimatedPage } from '@/design-system/motion/AnimatedPage'
import { cn } from '@/lib/cn'
import { HEADING, MUTED_TEXT, PILL_PRIMARY, PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { usePlanAccount } from '@/features/portfolio/usePlanAccount'
import { useProfileStore } from '@/features/profile/profileStore'
import { planAnnuity, type AnnuityOptionId } from './annuity'

/**
 * Annuity Options, opened from the Readiness card's View Annuity Options link. Three sections and nothing else:
 * an overview (the plan's name and what an income annuity is, with no dollar figures and apart from the readiness
 * estimate), the options this plan offers (who is paid, for how long, and whether the money used stays accessible;
 * side by side when there are two or more, a single card when there is one; never ranked or preselected), and the
 * next step (Get a Quote only when eligibility is confirmed and a quote destination exists; the plan's reason when
 * not yet eligible; Contact Plan Support when eligibility can't be confirmed). No purchase happens here.
 */

const QUESTIONS = ['who', 'how_long', 'access'] as const

const BACK =
  'mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-md text-[14px] font-semibold text-slate-600 transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:text-slate-300 dark:hover:text-white dark:focus-visible:ring-offset-slate-900'

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className={cn('text-[18px] font-bold leading-tight', HEADING)}>
      {children}
    </h2>
  )
}

export default function AnnuityOptionsPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const plan = planAnnuity(params)
  const account = usePlanAccount()
  const offered = plan.offered === true && plan.options.length > 0
  const ids = { overview: useId(), options: useId(), next: useId() }

  return (
    <AnimatedPage>
      <div className="w-full pb-6 pt-2 lg:pb-8 lg:pt-3">
        <Link to="/dashboard" className={BACK}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('annuity.back')}
        </Link>
        <header className="pb-5">
          <h1 className={cn('text-[28px] font-bold leading-tight', HEADING)}>{t('annuity.title')}</h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-text-secondary">{t('annuity.subtitle')}</p>
        </header>

        <div className="grid gap-5">
          {/* 1. Overview: the plan and what an income annuity does, with no amounts */}
          <CenterCard tone="loan">
            <section aria-labelledby={ids.overview} className="flex items-start gap-4">
              <span aria-hidden className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 sm:flex dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20">
                <Sunrise className="h-[22px] w-[22px]" />
              </span>
              <div className="min-w-0">
                <SectionTitle id={ids.overview}>{t('annuity.overview_title')}</SectionTitle>
                <p className={cn('mt-3 text-[13px]', MUTED_TEXT)}>{t('annuity.plan_label')}</p>
                <p className={cn('text-[16px] font-semibold', HEADING)}>{account.name}</p>
                <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-text-primary">{t('annuity.explain')}</p>
                <p className={cn('mt-1.5 max-w-[65ch] text-[13px] leading-relaxed', MUTED_TEXT)}>{t('annuity.explain_more')}</p>
              </div>
            </section>
          </CenterCard>

          {/* 2. Available options: only what this plan offers, in its order */}
          <CenterCard>
            <section aria-labelledby={ids.options}>
              <SectionTitle id={ids.options}>{t('annuity.options_title')}</SectionTitle>
              {offered ? (
                <>
                  <p className={cn('mt-1 text-[13px]', MUTED_TEXT)}>{t('annuity.options_sub', { count: plan.options.length })}</p>
                  {plan.options.length === 1 ? <SingleOption id={plan.options[0]} /> : <Comparison options={plan.options} />}
                </>
              ) : (
                <p className="mt-2 text-[14px] text-text-primary">{t('annuity.none')}</p>
              )}
            </section>
          </CenterCard>

          {/* 3. Next step: depends only on what the plan confirms */}
          {offered && (
            <CenterCard>
              <section aria-labelledby={ids.next}>
                <SectionTitle id={ids.next}>{t('annuity.next_title')}</SectionTitle>
                <NextStep eligibility={plan.eligibility} quoteUrl={plan.quoteUrl} />
              </section>
            </CenterCard>
          )}
        </div>
      </div>
    </AnimatedPage>
  )
}

/** One option on its own: the three answers as a list, no comparison grid */
function SingleOption({ id }: { id: AnnuityOptionId }) {
  const { t } = useTranslation()
  return (
    <div className="mt-4 rounded-2xl ring-1 ring-slate-200 dark:ring-white/10">
      <h3 className={cn('border-b border-slate-200 px-5 py-3.5 text-[16px] font-semibold dark:border-white/10', HEADING)}>{t(`annuity.option.${id}.name`)}</h3>
      <dl className="divide-y divide-slate-200 dark:divide-white/10">
        {QUESTIONS.map((q) => (
          <div key={q} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:gap-6">
            <dt className={cn('text-[13px] font-medium', MUTED_TEXT)}>{t(`annuity.q_${q}`)}</dt>
            <dd className="text-[14px] leading-relaxed text-text-primary">{t(`annuity.option.${id}.${q}`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Two or more options: a table from tablet up (questions down the side, options across); stacked cards on phones */
function Comparison({ options }: { options: AnnuityOptionId[] }) {
  const { t } = useTranslation()
  return (
    <>
      <div className="mt-4 hidden overflow-hidden rounded-2xl ring-1 ring-slate-200 md:block dark:ring-white/10">
        <table className="w-full table-fixed text-left">
          <caption className="sr-only">{t('annuity.options_title')}</caption>
          <thead className="bg-slate-50 dark:bg-white/[0.04]">
            <tr>
              <td className="w-[28%] px-5 py-3.5" />
              {options.map((id) => (
                <th key={id} scope="col" className={cn('px-5 py-3.5 text-[15px] font-semibold', HEADING)}>
                  {t(`annuity.option.${id}.name`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-white/10 dark:border-white/10">
            {QUESTIONS.map((q) => (
              <tr key={q} className="align-top">
                <th scope="row" className={cn('px-5 py-3.5 text-[13px] font-medium', MUTED_TEXT)}>
                  {t(`annuity.q_${q}`)}
                </th>
                {options.map((id) => (
                  <td key={id} className="px-5 py-3.5 text-[14px] leading-relaxed text-text-primary">
                    {t(`annuity.option.${id}.${q}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 grid gap-3 md:hidden">
        {options.map((id) => (
          <li key={id} className="rounded-2xl ring-1 ring-slate-200 dark:ring-white/10">
            <h3 className={cn('border-b border-slate-200 px-4 py-3 text-[15px] font-semibold dark:border-white/10', HEADING)}>{t(`annuity.option.${id}.name`)}</h3>
            <dl className="divide-y divide-slate-200 dark:divide-white/10">
              {QUESTIONS.map((q) => (
                <div key={q} className="px-4 py-3">
                  <dt className={cn('text-[12.5px] font-medium', MUTED_TEXT)}>{t(`annuity.q_${q}`)}</dt>
                  <dd className="mt-0.5 text-[14px] leading-relaxed text-text-primary">{t(`annuity.option.${id}.${q}`)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}

function NextStep({ eligibility, quoteUrl }: { eligibility: ReturnType<typeof planAnnuity>['eligibility']; quoteUrl: string | null }) {
  const { t } = useTranslation()
  const employer = useProfileStore((s) => s.employment.employer)
  const support = (
    <Link to="/service-requests?new=1&topic=question" className={cn(PILL_SECONDARY, 'mt-4 h-10 px-4 text-[14px]')}>
      {t('annuity.contact')}
    </Link>
  )

  if (eligibility.status === 'eligible')
    return (
      <div className="mt-2">
        {quoteUrl ? (
          // The words on the left, Get a Quote on the right from tablet up; on phones the button drops under them
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
            <div className="min-w-0">
              <p className="text-[14px] leading-relaxed text-text-primary">{t('annuity.eligible')}</p>
              <p className={cn('mt-1 max-w-[70ch] text-[13px] leading-relaxed', MUTED_TEXT)}>{t('annuity.eligible_quote')}</p>
            </div>
            <a href={quoteUrl} target="_blank" rel="noopener noreferrer" aria-label={t('annuity.get_quote_label')} className={cn(PILL_PRIMARY, 'shrink-0 gap-1.5 self-start text-[14px] sm:self-auto')}>
              {t('annuity.get_quote')}
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          </div>
        ) : (
          <>
            <p className="text-[14px] leading-relaxed text-text-primary">{t('annuity.eligible')}</p>
            <p className={cn('mt-1 text-[13px]', MUTED_TEXT)}>{t('annuity.no_quote')}</p>
            {support}
          </>
        )}
      </div>
    )

  if (eligibility.status === 'not_yet')
    return (
      <div className="mt-2 flex items-start gap-2.5">
        <Info aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-500 dark:text-slate-400" />
        <div>
          <p className="text-[14px] leading-relaxed text-text-primary">{t('annuity.not_yet')}</p>
          {eligibility.reasonKey && <p className={cn('mt-1 text-[13px] leading-relaxed', MUTED_TEXT)}>{t(`annuity.reason.${eligibility.reasonKey}`, { employer })}</p>}
        </div>
      </div>
    )

  return (
    <div className="mt-2">
      <p className="flex items-start gap-2.5 text-[14px] leading-relaxed text-text-primary">
        <CircleHelp aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-500 dark:text-slate-400" />
        {t('annuity.unverified')}
      </p>
      {support}
    </div>
  )
}

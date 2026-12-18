import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, CreditCard, HandCoins, History, ListChecks, MinusCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { getAppDateLocale } from '@/lib/dateLocale'
import { HEADING, MUTED_TEXT, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { openLoanChoice, openWithdrawalChoice } from '@/features/loan-assistant/loanChoice'
import { useAssistant } from '@/features/loan-assistant/assistantStore'
import { openAssistant } from '@/features/loan-assistant/openAssistant'
import { activeLoans, LOAN_PAYMENT_DAY } from '../../planLoans'
import { useTrackedTransactions } from '../../tracking/useTrackedTransactions'
import { loanAvailability, txDate, usd, withdrawalOptions } from '../txData'
import { useParticipantAge } from '../txFlowStore'
import { CenterCard, type CenterTone } from './centerParts'
import { trackedLabel } from './centerData'

/**
 * The Loans and Withdrawals page, kept to what someone needs before they start: two equal cards, Loan and Withdrawal,
 * each saying only whether the plan offers it to them right now and giving one action. The action still asks how to
 * continue (the assistant or on their own). Rates, terms, withdrawal types, estimates and disclosures live inside each
 * flow, not here, and no card shows a dollar figure: an amount would read as an approval. Below the cards, only if
 * there are any: the loans still being repaid and the loan or withdrawal requests still in progress. Past activity
 * stays in Transactions.
 */

type Availability = 'available' | 'unavailable' | 'unknown'

const LINE = 'divide-y divide-slate-200/80 dark:divide-white/10'

/** Whether a new loan is open to the participant: unknown when the plan's figures can't be read */
function loanStatus(): Availability {
  try {
    const a = loanAvailability()
    if (!Number.isFinite(a.available)) return 'unknown'
    return a.canBorrow ? 'available' : 'unavailable'
  } catch {
    return 'unknown'
  }
}

/** Whether any withdrawal type is open to the participant at their age: unknown when the plan lists none */
function withdrawalStatus(age: number): Availability {
  try {
    const options = withdrawalOptions(age)
    if (options.length === 0) return 'unknown'
    return options.some((o) => o.eligible) ? 'available' : 'unavailable'
  } catch {
    return 'unknown'
  }
}

export function MoneyOutCards() {
  const { t } = useTranslation()
  const age = useParticipantAge()
  const loan = useMemo(() => loanStatus(), [])
  const withdrawal = useMemo(() => withdrawalStatus(age), [age])
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <OptionCard
        Icon={HandCoins}
        tone="loan"
        title={t('tx.center.type.loan')}
        status={loan}
        unavailableText={t('tx.center.loan_unavailable')}
        cta={t('assist.card.take_loan')}
        onStart={openLoanChoice}
      />
      <OptionCard
        Icon={Banknote}
        tone="withdrawal"
        title={t('tx.center.type.withdrawal')}
        status={withdrawal}
        unavailableText={t('tx.center.lw_withdraw_unavailable')}
        cta={t('tx.center.lw_explore')}
        onStart={openWithdrawalChoice}
      />
    </div>
  )
}

function OptionCard({
  Icon,
  tone,
  title,
  status,
  unavailableText,
  cta,
  onStart,
}: {
  Icon: LucideIcon
  tone: CenterTone
  title: string
  status: Availability
  unavailableText: string
  cta: string
  onStart: () => void
}) {
  const { t } = useTranslation()
  const noteId = useId()
  const mark = {
    available: { Mark: CheckCircle2, text: t('tx.center.lw_available'), tone: 'text-emerald-700 dark:text-emerald-300' },
    unavailable: { Mark: MinusCircle, text: unavailableText, tone: 'text-slate-500 dark:text-slate-400' },
    unknown: { Mark: CircleHelp, text: t('tx.center.lw_unknown'), tone: 'text-slate-500 dark:text-slate-400' },
  }[status]
  return (
    <CenterCard tone={tone} className="flex flex-col">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200">
          <Icon className="h-5 w-5" />
        </span>
        <h2 className={cn('text-[17px] font-semibold', HEADING)}>{title}</h2>
      </div>
      <p id={noteId} className="mt-3 flex items-start gap-2 text-[14px] leading-snug text-slate-700 dark:text-slate-200">
        <mark.Mark aria-hidden className={cn('mt-0.5 h-4 w-4 shrink-0', mark.tone)} />
        {mark.text}
      </p>
      {/* Not available: no action. Available, or not confirmed: the flow checks the plan first */}
      {status !== 'unavailable' && (
        <div className="mt-auto pt-5">
          <button type="button" onClick={onStart} aria-haspopup="dialog" aria-describedby={noteId} className={cn(PILL_SECONDARY, 'h-10 gap-1.5 px-4 text-[14px]')}>
            {cta}
            <ChevronRight aria-hidden className="h-4 w-4" />
          </button>
        </div>
      )}
    </CenterCard>
  )
}

/** The icon, title and count every card under the options shares, as the dashboard's Active Loans card has them */
function CardHead({ Icon, title, sub, count }: { Icon: LucideIcon; title: string; sub?: string; count: number }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-200">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 className={cn('text-[16px] font-bold leading-tight', HEADING)}>{title}</h2>
          {sub && <p className={cn('mt-0.5 truncate text-[12px]', MUTED_TEXT)}>{sub}</p>}
        </div>
      </div>
      <span className={cn('rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold tabular-nums dark:bg-white/10', MUTED_TEXT)}>{count}</span>
    </div>
  )
}

/** Loans still being repaid and loan or withdrawal requests still in progress; nothing at all when there are none */
export function OpenActivity() {
  const { t } = useTranslation()
  const now = useNow()
  const loans = useMemo(() => activeLoans(now), [now])
  const tracked = useTrackedTransactions().filter(({ tx, timeline }) => (tx.type === 'loan' || tx.type === 'withdrawal') && !timeline.complete)
  const assistantLoan = useAssistant((s) => s.loan)
  // A loan request sent from the assistant: it lives in the assistant, which reopens on its receipt
  const sent = assistantLoan.stage === 'receipt' ? assistantLoan.request : undefined
  const requests = tracked.length + (sent ? 1 : 0)

  const requestsCard = requests > 0 && (
    <CenterCard>
      <CardHead Icon={ListChecks} title={t('tx.center.lw_in_progress')} count={requests} />
      <ul className={LINE}>
        {sent && (
          <RequestRow
            type={t('tx.center.type.loan')}
            refText={sent.ref}
            status={t('tx.center.lw_submitted')}
            action={
              <button type="button" onClick={() => openAssistant('loan')} className={cn(TEXT_LINK, 'text-[14px]')}>
                {t('tx.center.lw_view_request')}
              </button>
            }
          />
        )}
        {tracked.map(({ tx, timeline }) => (
          <RequestRow
            key={tx.id}
            type={trackedLabel(t, tx)}
            refText={tx.ref}
            status={t(`tracking.stage.${timeline.steps[timeline.currentIndex].key}`)}
            action={
              <Link to={`/transactions/requests/${tx.id}`} className={cn(TEXT_LINK, 'text-[14px]')}>
                {t('tx.center.lw_view_request')}
              </Link>
            }
          />
        ))}
      </ul>
    </CenterCard>
  )

  // With loans, they take the left column and the right column stacks the requests over Past Activity, which grows so
  // both columns end level. Without loans, the requests and Past Activity sit side by side, or Past Activity alone.
  if (loans.length > 0)
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <ActiveLoansCard loans={loans} />
        <div className="flex min-w-0 flex-col gap-4">
          {requestsCard}
          <PastActivity grow />
        </div>
      </div>
    )
  return (
    <div className={cn('grid items-stretch gap-4', requests > 0 && 'lg:grid-cols-2')}>
      {requestsCard}
      <PastActivity />
    </div>
  )
}

/** Where finished activity lives: one quiet card that points to Transactions */
function PastActivity({ grow }: { grow?: boolean }) {
  const { t } = useTranslation()
  return (
    <CenterCard className={cn('flex flex-col', grow && 'flex-1')}>
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-200">
          <History className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 className={cn('text-[16px] font-bold leading-tight', HEADING)}>{t('tx.center.lw_past_title')}</h2>
          <p className={cn('mt-1 text-[13px] leading-snug', MUTED_TEXT)}>{t('tx.center.lw_past_body')}</p>
        </div>
      </div>
      <div className="mt-auto pt-4">
        <Link to="/transactions" className={cn(TEXT_LINK, 'text-[14px]')}>
          {t('tx.center.lw_past_cta')}
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
    </CenterCard>
  )
}

function RequestRow({ type, refText, status, action }: { type: string; refText?: string; status: string; action: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className={cn('text-[14px] font-semibold', HEADING)}>{type}</p>
        <p className={cn('mt-0.5 text-[13px]', MUTED_TEXT)}>
          {status}
          {refText && <span className="font-mono"> · {refText}</span>}
        </p>
      </div>
      {action}
    </li>
  )
}

type ActiveLoan = ReturnType<typeof activeLoans>[number]

/** The next loan payment: the 15th of this month if it hasn't passed, otherwise next month's */
function nextDue(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + (now.getDate() > LOAN_PAYMENT_DAY ? 1 : 0), LOAN_PAYMENT_DAY)
}

/**
 * The loans still being repaid, laid out as the dashboard's Active Loans card: each loan's balance, next payment, how
 * much is paid off and how many payments are left, then the total. View Details opens the rest of a loan's facts.
 */
function ActiveLoansCard({ loans }: { loans: ActiveLoan[] }) {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const due = nextDue()
  const dueText = due.toLocaleDateString(locale, { month: 'short', day: 'numeric' })
  const total = loans.reduce((s, l) => s + l.balance, 0)
  return (
    <CenterCard className="flex h-full flex-col">
      <CardHead Icon={CreditCard} title={t('postDashboard.loans_title')} sub={t('postDashboard.loans_from_plan', { plan: loans[0].planName })} count={loans.length} />
      <ul className={cn('flex flex-col', LINE)}>
        {loans.map((l) => (
          <LoanRow key={l.ref} loan={l} due={due} dueText={dueText} />
        ))}
      </ul>
      <div className="mt-auto flex items-baseline justify-between border-t border-slate-200/80 pt-3 dark:border-white/10">
        <span className={cn('text-[12px]', MUTED_TEXT)}>{t('postDashboard.loans_total')}</span>
        <span className={cn('text-[16px] font-semibold tabular-nums', HEADING)}>{usd(total)}</span>
      </div>
    </CenterCard>
  )
}

/** One loan as the dashboard shows it, with View Details for its payoff date, amount borrowed and start date */
function LoanRow({ loan, due, dueText }: { loan: ActiveLoan; due: Date; dueText: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const locale = getAppDateLocale()
  const monthYear = (d: Date) => d.toLocaleDateString(locale, { month: 'short', year: 'numeric' })
  const payoff = new Date(due.getFullYear(), due.getMonth() + loan.paymentsLeft - 1, LOAN_PAYMENT_DAY)
  const facts: [string, string][] = [
    [t('tx.center.col_payoff'), monthYear(payoff)],
    [t('tx.center.lw_borrowed'), usd(loan.amount)],
    [t('tx.center.lw_started'), txDate(new Date(`${loan.originated}T00:00:00`))],
  ]
  return (
    <li className="py-3 first:pt-0">
      <div className="flex items-baseline justify-between gap-2">
        <p className={cn('min-w-0 truncate text-[14px] font-semibold', HEADING)}>{t(`postDashboard.loan_${loan.purpose}`)}</p>
        <p className={cn('shrink-0 text-[15px] font-semibold tabular-nums', HEADING)}>
          <span className="sr-only">{t('tx.center.lw_remaining')}: </span>
          {usd(loan.balance)}
        </p>
      </div>
      <div className={cn('mt-0.5 flex items-baseline justify-between gap-2 text-[12px]', MUTED_TEXT)}>
        <span>{loan.ref}</span>
        <span>{t('postDashboard.loan_next_short', { amount: usd(loan.payment), date: dueText })}</span>
      </div>
      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={loan.paidPct}
        aria-label={t('postDashboard.loan_paid', { pct: loan.paidPct })}
      >
        <div className="h-full rounded-full bg-status-success" style={{ width: `${loan.paidPct}%` }} />
      </div>
      <div className={cn('mt-1.5 flex justify-between text-[12px]', MUTED_TEXT)}>
        <span>{t('postDashboard.loan_paid', { pct: loan.paidPct })}</span>
        <span>{t('postDashboard.loan_left', { count: loan.paymentsLeft })}</span>
      </div>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)} className={cn(TEXT_LINK, 'mt-1.5 text-[13px]')}>
        {open ? t('tx.center.lw_details_hide') : t('tx.center.lw_details_show')}
        <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open && (
        <dl id={panelId} className="mt-2 grid grid-cols-3 gap-x-4 gap-y-2 rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className={cn('text-[12px]', MUTED_TEXT)}>{label}</dt>
              <dd className={cn('text-[13px] font-semibold tabular-nums', HEADING)}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

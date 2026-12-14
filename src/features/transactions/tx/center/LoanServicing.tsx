import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { getAppDateLocale } from '@/lib/dateLocale'
import { BODY_TEXT, HEADING, MUTED_TEXT, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { activeLoans, LOAN_PAYMENT_DAY, type LoanStatus } from '../../planLoans'
import { LOAN_RULES, txDate, usd } from '../txData'
import { CenterCard } from './centerParts'

/**
 * What a recordkeeper's participant site shows once someone has a loan: the open loans as a plain table (balance,
 * payment, next payment, payoff date) with Pay Off and Change Payment on each, the plan's loan rules as a list of
 * facts, and the other requests as plain links. No icon tiles. Every request opens a service request with the topic
 * filled in; every figure comes from `planLoans.ts` and `LOAN_RULES`, the same sources as the balances and the loan form.
 */

const LINE = 'border-slate-200/80 dark:border-white/10'
const requestTo = (topic: string) => `/service-requests?new=1&topic=${topic}`

/** The loan's next payment: the 15th of this month if it hasn't come yet, otherwise next month's */
function nextPaymentDate(now: number): Date {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth() + (d.getDate() < LOAN_PAYMENT_DAY ? 0 : 1), LOAN_PAYMENT_DAY)
}

interface LoanRow extends LoanStatus {
  name: string
  next: Date
  payoff: Date
}

export function YourLoans() {
  const { t } = useTranslation()
  const now = useNow()
  const loans = useMemo<LoanRow[]>(() => {
    const next = nextPaymentDate(now)
    return activeLoans(now).map((l) => ({
      ...l,
      name: t(`tx.center.label.loan_${l.purpose}`),
      next,
      payoff: new Date(next.getFullYear(), next.getMonth() + l.paymentsLeft - 1, LOAN_PAYMENT_DAY),
    }))
  }, [now, t])
  const total = loans.reduce((s, l) => s + l.balance, 0)
  const monthly = loans.reduce((s, l) => s + l.payment, 0)
  const monthYear = (d: Date) => d.toLocaleDateString(getAppDateLocale(), { month: 'short', year: 'numeric' })

  const actions = (l: LoanRow) => (
    <>
      <Link to={requestTo('loan_payoff')} aria-label={t('tx.center.pay_off_aria', { loan: l.name, ref: l.ref })} className={cn(TEXT_LINK, 'text-[13px]')}>
        {t('tx.center.pay_off')}
      </Link>
      <Link to={requestTo('loan_payment')} aria-label={t('tx.center.change_payment_aria', { loan: l.name, ref: l.ref })} className={cn(TEXT_LINK, 'text-[13px]')}>
        {t('tx.center.change_payment')}
      </Link>
    </>
  )
  const th = cn('px-4 py-2.5 text-[12px] font-medium', MUTED_TEXT)
  const strong = cn('block text-[14px] font-semibold tabular-nums', HEADING)
  const sub = cn('mt-0.5 block text-[12px]', MUTED_TEXT)

  return (
    <CenterCard noPadding className="overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
        <h2 className={cn('text-[16px] font-bold', HEADING)}>{t('tx.center.your_loans')}</h2>
        {loans.length > 0 && <p className={cn('text-[13px]', MUTED_TEXT)}>{t('tx.center.loans_open', { count: loans.length, max: LOAN_RULES.maxLoans })}</p>}
      </div>

      {loans.length === 0 ? (
        <p className={cn('border-t px-5 py-4 text-[14px] sm:px-6', LINE, BODY_TEXT)}>{t('tx.center.loans_none')}</p>
      ) : (
        <>
          {/* Wide screens: one row per loan */}
          <table className="hidden w-full table-fixed text-left xl:table">
            <caption className="sr-only">{t('tx.center.your_loans')}</caption>
            <colgroup>
              <col className="w-[30%]" />
              <col className="w-[14%]" />
              <col className="w-[12%]" />
              <col className="w-[15%]" />
              <col className="w-[15%]" />
              <col className="w-[14%]" />
            </colgroup>
            <thead className={cn('border-y bg-slate-50/80 dark:bg-white/[0.03]', LINE)}>
              <tr>
                <th scope="col" className={cn(th, 'pl-6')}>{t('tx.center.col_loan')}</th>
                <th scope="col" className={cn(th, 'text-right')}>{t('tx.center.col_balance')}</th>
                <th scope="col" className={cn(th, 'text-right')}>{t('tx.center.col_payment')}</th>
                <th scope="col" className={th}>{t('tx.center.col_next')}</th>
                <th scope="col" className={th}>{t('tx.center.col_payoff')}</th>
                <th scope="col" className={cn(th, 'pr-6')}>
                  <span className="sr-only">{t('tx.center.col_actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className={cn('divide-y', 'divide-slate-200/80 dark:divide-white/10')}>
              {loans.map((l) => (
                <tr key={l.ref} className="align-top">
                  <th scope="row" className="py-4 pl-6 pr-4 text-left font-normal">
                    <span className={strong}>{l.name}</span>
                    <span className={sub}>{t('tx.center.loan_ref_taken', { ref: l.ref, date: txDate(new Date(`${l.originated}T00:00:00`)) })}</span>
                  </th>
                  <td className="px-4 py-4 text-right">
                    <span className={strong}>{usd(l.balance)}</span>
                    <span className={sub}>{t('tx.center.loan_borrowed', { amount: usd(l.amount) })}</span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <span className={strong}>{usd(l.payment)}</span>
                    <span className={sub}>{t('tx.center.loan_a_month')}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={strong}>{txDate(l.next)}</span>
                    <span className={sub}>{t('tx.center.loan_from_pay')}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={strong}>{monthYear(l.payoff)}</span>
                    <span className={sub}>{t('tx.center.loan_left', { count: l.paymentsLeft })}</span>
                  </td>
                  <td className="py-4 pl-4 pr-6">
                    <div className="flex flex-col items-end gap-1.5">{actions(l)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className={cn('border-t', LINE)}>
              <tr>
                <th scope="row" className={cn('py-3 pl-6 pr-4 text-left text-[13px] font-semibold', HEADING)}>{t('tx.center.loans_total')}</th>
                <td className={cn('px-4 py-3 text-right text-[14px] font-bold tabular-nums', HEADING)}>{usd(total)}</td>
                <td className={cn('px-4 py-3 text-right text-[14px] font-bold tabular-nums', HEADING)}>{usd(monthly)}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>

          {/* Phones and tablets: each loan's figures as a short list */}
          <ul className={cn('divide-y border-t xl:hidden', LINE, 'divide-slate-200/80 dark:divide-white/10')}>
            {loans.map((l) => (
              <li key={l.ref} className="px-5 py-4 sm:px-6">
                <p className={strong}>{l.name}</p>
                <p className={sub}>{t('tx.center.loan_ref_taken', { ref: l.ref, date: txDate(new Date(`${l.originated}T00:00:00`)) })}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                  <Fact label={t('tx.center.col_balance')} value={usd(l.balance)} sub={t('tx.center.loan_borrowed', { amount: usd(l.amount) })} />
                  <Fact label={t('tx.center.col_payment')} value={usd(l.payment)} sub={t('tx.center.loan_a_month')} />
                  <Fact label={t('tx.center.col_next')} value={txDate(l.next)} sub={t('tx.center.loan_from_pay')} />
                  <Fact label={t('tx.center.col_payoff')} value={monthYear(l.payoff)} sub={t('tx.center.loan_left', { count: l.paymentsLeft })} />
                </dl>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">{actions(l)}</div>
              </li>
            ))}
            <li className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 py-3 sm:px-6">
              <span className={cn('text-[13px] font-semibold', HEADING)}>{t('tx.center.loans_total')}</span>
              <span className={cn('text-[14px] font-bold tabular-nums', HEADING)}>{t('tx.center.loans_total_line', { total: usd(total), monthly: usd(monthly) })}</span>
            </li>
          </ul>
        </>
      )}
    </CenterCard>
  )
}

function Fact({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <dt className={cn('text-[12px]', MUTED_TEXT)}>{label}</dt>
      <dd className={cn('text-[14px] font-semibold tabular-nums', HEADING)}>{value}</dd>
      <dd className={cn('text-[12px]', MUTED_TEXT)}>{sub}</dd>
    </div>
  )
}

/** A plain card: heading, an optional line under it, its body, and a link at the foot */
function PlainCard({ title, line, children, foot }: { title: string; line?: string; children: ReactNode; foot: ReactNode }) {
  return (
    <CenterCard noPadding className="flex flex-col overflow-hidden">
      <div className="px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
        <h2 className={cn('text-[16px] font-bold', HEADING)}>{title}</h2>
        {line && <p className={cn('mt-0.5 text-[13px]', MUTED_TEXT)}>{line}</p>}
      </div>
      <div className={cn('flex-1 border-t', LINE)}>{children}</div>
      <div className={cn('border-t px-5 py-3.5 sm:px-6', LINE)}>{foot}</div>
    </CenterCard>
  )
}

/** The plan's loan rules, the way a plan's loan policy lists them */
export function LoanRules() {
  const { t } = useTranslation()
  const years = (months: number) => months / 12
  const rules: [string, string][] = [
    [t('tx.center.rule_rate'), t('tx.center.rule_rate_value', { rate: LOAN_RULES.ratePct })],
    [t('tx.center.rule_amount'), t('tx.center.rule_amount_value', { min: usd(LOAN_RULES.minAmount), cap: usd(LOAN_RULES.cap) })],
    [t('tx.center.rule_open'), t('tx.center.rule_open_value', { max: LOAN_RULES.maxLoans })],
    [
      t('tx.center.rule_term'),
      t('tx.center.rule_term_value', {
        min: years(LOAN_RULES.terms.general.minMonths),
        max: years(LOAN_RULES.terms.general.maxMonths),
        home: years(LOAN_RULES.terms.residential.maxMonths),
      }),
    ],
    [t('tx.center.rule_fee'), t('tx.center.rule_fee_value', { fee: usd(LOAN_RULES.originationFee) })],
    [t('tx.center.rule_repay'), t('tx.center.rule_repay_value', { day: LOAN_RULES.paymentDay })],
    [t('tx.center.rule_leave'), t('tx.center.rule_leave_value')],
  ]
  return (
    <PlainCard
      title={t('tx.center.rules_title')}
      line={t('tx.center.rules_line')}
      foot={
        <Link to="/documents" className={cn(TEXT_LINK, 'text-[14px]')}>
          {t('tx.center.rules_spd')}
        </Link>
      }
    >
      <dl className="divide-y divide-slate-200/80 dark:divide-white/10">
        {rules.map(([label, value]) => (
          <div key={label} className="grid gap-0.5 px-5 py-3 sm:grid-cols-[minmax(0,170px)_minmax(0,1fr)] sm:gap-4 sm:px-6">
            <dt className={cn('text-[13px]', MUTED_TEXT)}>{label}</dt>
            <dd className={cn('text-[13px] font-medium leading-snug', HEADING)}>{value}</dd>
          </div>
        ))}
      </dl>
    </PlainCard>
  )
}

/** Everything else someone with a loan or a withdrawal asks for, as plain links */
export function OtherRequests() {
  const { t } = useTranslation()
  const topics = ['payout_account', 'tax_withholding', 'check', 'question'] as const
  return (
    <PlainCard
      title={t('tx.center.other_title')}
      line={t('tx.center.other_line')}
      foot={
        <Link to="/transactions" className={cn(TEXT_LINK, 'text-[14px]')}>
          {t('tx.center.history_link')}
        </Link>
      }
    >
      <ul className="divide-y divide-slate-200/80 dark:divide-white/10">
        {topics.map((topic) => (
          <li key={topic}>
            <Link
              to={requestTo(topic)}
              className="block px-5 py-3.5 text-[14px] font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-6 dark:text-blue-300"
            >
              {t(`support.topic.${topic}`)}
            </Link>
          </li>
        ))}
      </ul>
    </PlainCard>
  )
}

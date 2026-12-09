import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, HandCoins, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, DIVIDE, HEADING, MUTED_TEXT, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { LEAVING_OPTIONS, LOAN_RULES, PAYOUT_DAYS, loanAvailability, separationAvailable, usd, withdrawalOptions, withdrawalTaxes } from '../txData'
import { useParticipantAge } from '../txFlowStore'
import { toggleChip } from '../txStyles'
import { CenterCard, CenterCardHeader } from './centerParts'

type Situation = 'working' | 'leaving'

/**
 * Loan and withdrawal side by side for someone still working, each with what it is in one line and how much is
 * available; switch to Leaving for what happens to the account after the last day, with the time and cost of each.
 * Both start buttons are white secondary buttons: nothing on the page competes with them. It leads the Loans and Withdrawals page.
 */
export function TakeMoneyOut() {
  const { t } = useTranslation()
  const [situation, setSituation] = useState<Situation>('working')

  return (
    <CenterCard tone="green">
      <CenterCardHeader
        Icon={Wallet}
        title={t('tx.center.out_title')}
        right={
          <div role="radiogroup" aria-label={t('tx.center.situation')} className="flex gap-1.5">
            {(['working', 'leaving'] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={situation === s} onClick={() => setSituation(s)} className={toggleChip(situation === s)}>
                {t(`tx.center.situation_${s}`)}
              </button>
            ))}
          </div>
        }
      />
      {situation === 'working' ? <Working /> : <Leaving />}
    </CenterCard>
  )
}

function Working() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const age = useParticipantAge()
  const loan = useMemo(() => loanAvailability(), [])
  const withdrawMax = useMemo(() => Math.max(0, ...withdrawalOptions(age).filter((o) => o.eligible).map((o) => o.max)), [age])

  return (
    <div className={cn('grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0', DIVIDE)}>
      <Option
        Icon={HandCoins}
        title={t('tx.center.loan_title')}
        line={t('tx.center.loan_line')}
        figureLabel={t('tx.center.up_to')}
        figure={usd(loan.available)}
        figureSub={t('tx.center.loan_sub', { rate: LOAN_RULES.ratePct, open: loan.openLoans, max: loan.maxLoans })}
        cta={t('tx.center.loan_cta')}
        onStart={() => navigate('/transactions/loan')}
        disabledNote={loan.canBorrow ? null : t('tx.center.loan_unavailable')}
      />
      <Option
        Icon={Banknote}
        title={t('tx.center.withdraw_title')}
        line={t('tx.center.withdraw_line')}
        figureLabel={t('tx.center.up_to')}
        figure={usd(withdrawMax)}
        figureSub={t('tx.center.withdraw_sub')}
        cta={t('tx.center.withdraw_cta')}
        onStart={() => navigate('/transactions/withdrawal')}
      />
    </div>
  )
}

function Option({
  Icon,
  title,
  line,
  figureLabel,
  figure,
  figureSub,
  cta,
  onStart,
  disabledNote,
}: {
  Icon: LucideIcon
  title: string
  line: string
  figureLabel: string
  figure: string
  figureSub: string
  cta: string
  onStart: () => void
  disabledNote?: string | null
}) {
  return (
    <div className="flex flex-col py-5 first:pt-0 last:pb-0 md:py-0 md:first:pr-6 md:last:pl-6">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/20"
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <h3 className={cn('text-[15px] font-bold', HEADING)}>{title}</h3>
      </div>
      <p className={cn('mt-2 text-[13px] leading-snug', BODY_TEXT)}>{line}</p>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
        <div>
          <p className={cn('text-[12px]', MUTED_TEXT)}>{figureLabel}</p>
          <p className={cn('text-[24px] font-bold leading-tight tracking-tight tabular-nums', HEADING)}>{figure}</p>
          <p className={cn('text-[12px]', MUTED_TEXT)}>{figureSub}</p>
        </div>
        <button type="button" onClick={onStart} disabled={!!disabledNote} className={cn(PILL_SECONDARY, 'h-10 px-5')}>
          {cta}
        </button>
      </div>
      {disabledNote && <p className={cn('mt-3 text-[12px]', MUTED_TEXT)}>{disabledNote}</p>}
    </div>
  )
}

const LEAVING_TIME: Record<(typeof LEAVING_OPTIONS)[number], string | null> = { roll_ira: '1–2', stay: null, move_plan: '2–3', cash: PAYOUT_DAYS.check }

function Leaving() {
  const { t } = useTranslation()
  const age = useParticipantAge()
  const cashCost = useMemo(() => {
    const gross = separationAvailable()
    const tax = withdrawalTaxes(gross, 'separation', age)
    return tax.federal + tax.state + tax.penalty
  }, [age])

  return (
    <div>
      <p className={cn('mb-3 text-[13px]', BODY_TEXT)}>{t('tx.center.leaving_intro', { amount: usd(separationAvailable()) })}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left">
          <thead>
            <tr className={cn('border-b border-slate-200/80 text-[12px] dark:border-white/10', MUTED_TEXT)}>
              <th scope="col" className="py-2 pr-4 font-medium">
                {t('tx.center.leaving_col_option')}
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                {t('tx.center.leaving_col_time')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                {t('tx.center.leaving_col_cost')}
              </th>
            </tr>
          </thead>
          <tbody className={cn('divide-y', DIVIDE)}>
            {LEAVING_OPTIONS.map((o) => {
              const days = LEAVING_TIME[o]
              return (
                <tr key={o} className="align-top">
                  <td className="py-3 pr-4">
                    <p className={cn('text-[14px] font-semibold', HEADING)}>{t(`tx.center.leave_${o}`)}</p>
                    <p className={cn('text-[13px]', BODY_TEXT)}>{t(`tx.center.leave_${o}_line`)}</p>
                  </td>
                  <td className={cn('whitespace-nowrap py-3 pr-4 text-[13px] font-medium', HEADING)}>
                    {days ? (o === 'cash' ? t('tx.common.business_days', { days }) : t('tx.center.weeks', { weeks: days })) : t('tx.center.nothing_to_do')}
                  </td>
                  <td className={cn('py-3 text-right text-[13px] font-medium', o === 'cash' ? 'text-amber-700 dark:text-amber-300' : HEADING)}>
                    {o === 'cash' ? t('tx.center.cost_cash', { amount: usd(cashCost) }) : t(`tx.center.cost_${o}`)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className={cn('mt-4 text-[13px]', BODY_TEXT)}>
        {t('tx.center.leaving_note')}{' '}
        <Link to="/advisor" className={TEXT_LINK}>
          {t('tx.center.talk_advisor')}
        </Link>
      </p>
    </div>
  )
}

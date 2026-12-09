import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, PILL_PRIMARY, RULE } from '@/features/enrollment/enrollmentUi'
import { LOAN_RULES, LOAN_TERM_CHOICES, TX_PLAN, loanPayment, usd, type LoanAvailability, type LoanKind } from '../txData'
import { ChoiceCard, ChoiceGroup, MoneyField, Note, Panel, Segmented, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useLoanDraft } from './loanDraft'

/** Step 1: what you can borrow, how much, and over how long, with the monthly payment for each term */
export default function LoanAmount() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, avail } = useLoanDraft()

  if (!avail.canBorrow) return <NotEligible avail={avail} />

  const error =
    d.amount < LOAN_RULES.minAmount
      ? t('tx.loan.amount_min', { min: usd(LOAN_RULES.minAmount) })
      : d.amount > avail.available
        ? t('tx.loan.amount_max', { max: usd(avail.available) })
        : null
  const chosen = loanPayment(d.amount || 0, d.months)

  const setKind = (kind: LoanKind) => {
    const terms = LOAN_TERM_CHOICES[kind]
    set({ kind, months: terms.includes(d.months) ? d.months : terms[kind === 'general' ? 2 : 1] })
  }

  return (
    <>
      <StepIntro title={t('tx.loan.amount_title')} sub={t('tx.loan.amount_sub')} />

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <p className={cn('text-[13px] font-medium', MUTED_TEXT)}>{t('tx.loan.available')}</p>
            <p className={cn('mt-0.5 text-[30px] font-bold leading-none tracking-tight tabular-nums', HEADING)}>{usd(avail.available)}</p>
          </div>
          <dl className="flex gap-8">
            <div>
              <dt className={cn('text-[12px]', MUTED_TEXT)}>{t('tx.loan.rate')}</dt>
              <dd className={cn('text-[15px] font-semibold', HEADING)}>{t('tx.loan.rate_value', { rate: LOAN_RULES.ratePct })}</dd>
            </div>
            <div>
              <dt className={cn('text-[12px]', MUTED_TEXT)}>{t('tx.loan.open_loans')}</dt>
              <dd className={cn('text-[15px] font-semibold', HEADING)}>{t('tx.loan.open_loans_value', { open: avail.openLoans, max: avail.maxLoans })}</dd>
            </div>
          </dl>
        </div>
        <p className={cn('mt-3 text-[13px]', BODY_TEXT)}>
          {t('tx.loan.available_how', { vested: usd(TX_PLAN.vested), owed: usd(avail.outstanding) })}
        </p>
      </Panel>

      <Panel className="mt-4">
        <Segmented
          label={t('tx.loan.kind')}
          value={d.kind}
          onChange={setKind}
          options={[
            { value: 'general', label: t('tx.loan.kind_general') },
            { value: 'residential', label: t('tx.loan.kind_residential') },
          ]}
        />
        <p className={cn('mt-2 text-[13px]', BODY_TEXT)}>{t(`tx.loan.kind_${d.kind}_desc`)}</p>

        <div className={cn('mt-6 border-t pt-6', RULE)}>
          <MoneyField
            big
            label={t('tx.loan.amount')}
            value={d.amount}
            onChange={(amount) => set({ amount })}
            min={LOAN_RULES.minAmount}
            max={avail.available}
            error={d.amount ? error : null}
          />
          <input
            type="range"
            aria-label={t('tx.loan.amount_slider')}
            min={LOAN_RULES.minAmount}
            max={avail.available}
            step={LOAN_RULES.step}
            value={Math.min(Math.max(d.amount, LOAN_RULES.minAmount), avail.available)}
            onChange={(e) => set({ amount: Number(e.target.value) })}
            className="mt-3 w-full cursor-pointer accent-[var(--color-primary)]"
          />
        </div>

        <div className={cn('mt-6 border-t pt-6', RULE)}>
          <ChoiceGroup label={t('tx.loan.term')} className="sm:grid-cols-2">
            {LOAN_TERM_CHOICES[d.kind].map((months) => {
              const p = loanPayment(d.amount || 0, months)
              return (
                <ChoiceCard
                  key={months}
                  selected={d.months === months}
                  onSelect={() => set({ months })}
                  title={t('tx.common.years', { count: months / 12 })}
                  desc={t('tx.loan.term_interest', { interest: usd(p.totalInterest) })}
                  aside={usd(p.payment, true)}
                  asideSub={t('tx.loan.a_month')}
                />
              )
            })}
          </ChoiceGroup>
          <div className="mt-5 space-y-2">
            <Note>{t('tx.loan.interest_back', { interest: usd(chosen.totalInterest) })}</Note>
            <Note tone="warn">{t('tx.loan.leave_warn')}</Note>
          </div>
        </div>
      </Panel>

      <StepActions
        disabled={!!error}
        hint={error}
        onNext={() => {
          set({ kind: d.kind, amount: d.amount, months: d.months })
          next()
        }}
      />
    </>
  )
}

function NotEligible({ avail }: { avail: LoanAvailability }) {
  const { t } = useTranslation()
  return (
    <Panel>
      <h2 className={cn('text-[18px] font-bold', HEADING)}>{t('tx.loan.not_eligible_title')}</h2>
      <p className={cn('mt-2 text-[14px]', BODY_TEXT)}>
        {avail.openLoans >= avail.maxLoans
          ? t('tx.loan.not_eligible_max', { max: avail.maxLoans })
          : t('tx.loan.not_eligible_low', { owed: usd(avail.outstanding), min: usd(LOAN_RULES.minAmount) })}
      </p>
      <Link to="/loans-withdrawals" className={cn(PILL_PRIMARY, 'mt-5 px-6')}>
        {t('tx.common.lw_home')}
      </Link>
    </Panel>
  )
}

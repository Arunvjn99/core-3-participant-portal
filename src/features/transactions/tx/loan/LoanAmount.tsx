import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { LOAN_RULES, LOAN_TERM_CHOICES, loanPayment, txPlan, usd, type LoanAvailability, type LoanKind } from '../txData'
import { ChoiceCard, ChoiceGroup, MoneyField, Note, Panel, Segmented, StepActions, StepColumns, StepIntro } from '../ui'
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

      <StepColumns
        asideFirst
        aside={
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 lg:block">
              <div>
                <p className="text-[13px] font-medium text-muted-foreground">{t('tx.loan.available')}</p>
                <p className="mt-0.5 text-[30px] font-bold leading-none tracking-tight tabular-nums text-foreground">{usd(avail.available)}</p>
              </div>
              <dl className="flex gap-8 lg:mt-4">
                <div>
                  <dt className="text-[12px] text-muted-foreground">{t('tx.loan.rate')}</dt>
                  <dd className="text-[15px] font-semibold text-foreground">{t('tx.loan.rate_value', { rate: LOAN_RULES.ratePct })}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted-foreground">{t('tx.loan.open_loans')}</dt>
                  <dd className="text-[15px] font-semibold text-foreground">{t('tx.loan.open_loans_value', { open: avail.openLoans, max: avail.maxLoans })}</dd>
                </div>
              </dl>
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">
              {t('tx.loan.available_how', { vested: usd(txPlan().vested), owed: usd(avail.outstanding) })}
            </p>
          </Panel>
        }
      >
        <Panel>
          <Segmented
            label={t('tx.loan.kind')}
            value={d.kind}
            onChange={setKind}
            options={[
              { value: 'general', label: t('tx.loan.kind_general') },
              { value: 'residential', label: t('tx.loan.kind_residential') },
            ]}
          />
          <p className="mt-2 text-[13px] text-muted-foreground">{t(`tx.loan.kind_${d.kind}_desc`)}</p>

          <Separator className="my-6" />

          <div>
            <MoneyField
              big
              label={t('tx.loan.amount')}
              value={d.amount}
              onChange={(amount) => set({ amount })}
              min={LOAN_RULES.minAmount}
              max={avail.available}
              error={d.amount ? error : null}
            />
            <Slider
              aria-label={t('tx.loan.amount_slider')}
              min={LOAN_RULES.minAmount}
              max={avail.available}
              step={LOAN_RULES.step}
              value={[Math.min(Math.max(d.amount, LOAN_RULES.minAmount), avail.available)]}
              onValueChange={([amount]) => set({ amount })}
              className="mt-2"
            />
          </div>

          <Separator className="my-6" />

          <div>
            <ChoiceGroup label={t('tx.loan.term')} value={String(d.months)} onValueChange={(v) => set({ months: Number(v) })} className="sm:grid-cols-2">
              {LOAN_TERM_CHOICES[d.kind].map((months) => {
                const p = loanPayment(d.amount || 0, months)
                return (
                  <ChoiceCard
                    key={months}
                    value={String(months)}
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
      </StepColumns>
    </>
  )
}

function NotEligible({ avail }: { avail: LoanAvailability }) {
  const { t } = useTranslation()
  return (
    <Panel>
      <h2 className="text-[18px] font-bold text-foreground">{t('tx.loan.not_eligible_title')}</h2>
      <p className="mt-2 text-[14px] text-muted-foreground">
        {avail.openLoans >= avail.maxLoans
          ? t('tx.loan.not_eligible_max', { max: avail.maxLoans })
          : t('tx.loan.not_eligible_low', { owed: usd(avail.outstanding), min: usd(LOAN_RULES.minAmount) })}
      </p>
      <Button asChild className="mt-5 h-11 rounded-full px-6 text-[14px] font-semibold">
        <Link to="/loans-withdrawals">{t('tx.common.lw_home')}</Link>
      </Button>
    </Panel>
  )
}

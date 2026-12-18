import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, HandCoins, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, PILL_SECONDARY, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { LOAN_RULES, loanAvailability, usd, withdrawalOptions } from '../txData'
import { useParticipantAge } from '../txFlowStore'
import { CenterCard, CenterCardHeader } from './centerParts'
import { openLoanChoice, openWithdrawalChoice } from '@/features/loan-assistant/loanChoice'
import { useAssistant } from '@/features/loan-assistant/assistantStore'

/**
 * Loan and withdrawal as two cards of their own, each with what it is in one line and how much is available. The
 * card's button asks how the participant would like to continue (the Loan or Withdrawal Assistant, or on their own),
 * and the loan card says when a request the assistant sent is waiting. Every button is a white secondary button: nothing on
 * the page competes with them. It leads the Loans and Withdrawals page.
 */
export function TakeMoneyOut() {
  const { t } = useTranslation()
  return (
    <section aria-label={t('tx.center.out_title')} className="grid gap-4">
      <CenterCardHeader Icon={Wallet} title={t('tx.center.out_title')} className="mb-0 px-1" />
      <Working />
    </section>
  )
}

function Working() {
  const { t } = useTranslation()
  const age = useParticipantAge()
  const loan = useMemo(() => loanAvailability(), [])
  const withdrawMax = useMemo(() => Math.max(0, ...withdrawalOptions(age).filter((o) => o.eligible).map((o) => o.max)), [age])
  const draft = useAssistant((x) => x.loan)
  // A request the assistant sent shows here; a draft in progress doesn't need a line of its own
  const loanNote = draft.stage === 'receipt' && draft.request ? t('assist.card.sent', { ref: draft.request.ref }) : null

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Option
        Icon={HandCoins}
        title={t('tx.center.loan_title')}
        line={t('tx.center.loan_line')}
        figureLabel={t('tx.center.up_to')}
        figure={usd(loan.available)}
        figureSub={t('tx.center.loan_sub', { rate: LOAN_RULES.ratePct, open: loan.openLoans, max: loan.maxLoans })}
        cta={t('assist.card.take_loan')}
        onStart={openLoanChoice}
        opensDialog
        note={loanNote}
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
        onStart={openWithdrawalChoice}
        opensDialog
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
  opensDialog,
  onManual,
  note,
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
  /** The button asks how to continue first */
  opensDialog?: boolean
  /** A link beside the button to do it on your own */
  onManual?: () => void
  /** A draft or a request waiting in the assistant */
  note?: string | null
  disabledNote?: string | null
}) {
  const { t } = useTranslation()
  return (
    <CenterCard tone="green" className="flex flex-col">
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
      {note && !disabledNote && <p className="mt-2 text-[12px] font-medium leading-snug text-primary dark:text-blue-300">{note}</p>}
      <div className="mt-auto pt-4">
        <p className={cn('text-[12px]', MUTED_TEXT)}>{figureLabel}</p>
        <p className={cn('text-[24px] font-bold leading-tight tracking-tight tabular-nums', HEADING)}>{figure}</p>
        <p className={cn('text-[12px]', MUTED_TEXT)}>{figureSub}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={onStart} disabled={!!disabledNote} aria-haspopup={opensDialog ? 'dialog' : undefined} className={cn(PILL_SECONDARY, 'h-10 px-5')}>
            {cta}
          </button>
          {!disabledNote && onManual && (
            <button type="button" onClick={onManual} aria-label={`${t('assist.card.manual')}: ${title}`} className={cn(TEXT_LINK, 'text-[13px]')}>
              {t('assist.card.manual')}
            </button>
          )}
        </div>
      </div>
      {disabledNote && <p className={cn('mt-3 text-[12px]', MUTED_TEXT)}>{disabledNote}</p>}
    </CenterCard>
  )
}

import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleAlert, Clock, Loader2, RotateCcw, ShieldQuestion } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { usd, txDate } from '@/features/transactions/tx/txData'
import { useAssistant, type LoanStopInfo } from '../assistantStore'
import { Body, CardHeading, CardShell, DemoBadge, EstimateBadge, Fine, ResultHero, StatusBadge } from './parts'

export interface PathLinks {
  manual: () => void
  support: () => void
}

/** A secondary action on a card: shadcn's outline button as a white pill */
const PILL = 'h-10 rounded-full px-5 text-[13.5px]'
/** A text link on a card */
const LINK = 'h-auto p-0 text-[13px] font-semibold'

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** Asks before reading a record that needs the participant's say-so; nothing is read until they allow it */
export function PermissionCard() {
  const { t } = useTranslation()
  const answer = useAssistant((x) => x.answerPermission)
  const id = useId()
  return (
    <CardShell labelledBy={id} className="px-5 py-5">
      <CardHeading id={id}>
        <span className="flex items-center gap-2">
          <ShieldQuestion aria-hidden className="h-4 w-4 text-primary" />
          {t('assist.permission.title')}
        </span>
      </CardHeading>
      <Body className="mt-1.5">{t('assist.permission.body')}</Body>
      <Fine className="mt-1.5">{t('assist.permission.only')}</Fine>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button type="button" variant="outline" onClick={() => void answer(true)} className={PILL}>
          {t('assist.permission.allow')}
        </Button>
        <Button type="button" variant="link" onClick={() => void answer(false)} className={LINK}>
          {t('assist.permission.deny')}
        </Button>
      </div>
    </CardShell>
  )
}

/** The checks found something the assistant can't go past: why, in plain words, and the participant's own ways on */
export function StoppedCard({ stop, links, onRetry }: { stop: LoanStopInfo; links: PathLinks; onRetry: () => void }) {
  const { t } = useTranslation()
  const id = useId()
  const body =
    stop.reason === 'conflict'
      ? t('assist.stop.conflict', { profile: t(`profile.d.payroll_${stop.profile}`).toLowerCase(), payroll: t(`profile.d.payroll_${stop.payroll}`).toLowerCase() })
      : stop.reason === 'missing'
        ? t('assist.stop.missing')
        : stop.reason === 'not_available'
          ? stop.why === 'max_loans'
            ? t('assist.stop.max_loans', { open: stop.openLoans, max: stop.maxLoans })
            : t('assist.stop.too_little', { owed: usd(stop.outstanding) })
          : t('assist.stop.declined')
  return (
    <CardShell labelledBy={id} className="pb-5">
      <ResultHero tone="warning" Icon={CircleAlert} id={id} title={t(stop.reason === 'not_available' ? 'assist.stop.title_unavailable' : 'assist.stop.title')}>
        {body}
      </ResultHero>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 px-5">
        <Button type="button" variant="outline" onClick={links.manual} className={PILL}>
          {t('assist.ws.own')}
        </Button>
        <Button type="button" variant="link" onClick={links.support} className={LINK}>
          {t('assist.contact_support')}
        </Button>
        <Button type="button" variant="link" onClick={onRetry} className={cn(LINK, 'gap-1.5')}>
          <RotateCcw aria-hidden className="!size-3.5" />
          {t('assist.ws.check_again')}
        </Button>
      </div>
    </CardShell>
  )
}

/**
 * The receipt for the one request created, and where it stands. It says Submitted; Approved only when the decision
 * service says so. The status follows the request: submitted, the spouse's consent when the plan needs it, the plan's
 * review, then the money.
 */
export function LoanReceipt({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const s = useAssistant((x) => x.loan)
  const reset = useAssistant((x) => x.resetLoan)
  const id = useId()
  const r = s.request
  if (!r) return null
  const q = r.payload.quote
  const submitted = new Date(r.submittedAt)
  const bank = s.lookup ? `${s.lookup.payout.bankName} ••${s.lookup.payout.last4}` : ''
  const consent = r.payload.spousalConsent === 'pending'
  const decided = s.decision === 'approved'

  return (
    <CardShell labelledBy={id}>
      {/* Sent and waiting on the plan: a blue clock. A green check only once the plan has approved it. */}
      <ResultHero tone={decided ? 'success' : 'pending'} Icon={decided ? Check : Clock} id={id} title={t('assist.receipt.title')} aside={<DemoBadge />}>
        {t('assist.receipt.ref', { ref: r.ref, date: txDate(submitted, false), time: time(r.submittedAt) })}
      </ResultHero>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border px-5 py-4 text-[13px] sm:grid-cols-3">
        <Fact label={t('assist.review.type')}>{t(`assist.type.${r.payload.type}`)}</Fact>
        <Fact label={t('assist.review.amount')}>{usd(q.amount)}</Fact>
        <Fact label={t('assist.review.term')}>{t('assist.term', { count: q.months / 12 })}</Fact>
        <Fact label={t('assist.review.rate')}>{t('assist.review.rate_value', { rate: `${q.ratePct}%` })}</Fact>
        <Fact label={t('assist.review.payment')}>
          <span className="flex flex-wrap items-center gap-1.5">
            {usd(q.perPaycheck, true)} <EstimateBadge className="px-1.5 py-0 text-[10px]" />
          </span>
        </Fact>
        <Fact label={t('assist.review.gross')}>{usd(q.gross, true)}</Fact>
        {bank && <Fact label={t('assist.review.paid_to')}>{bank}</Fact>}
      </dl>

      <div className="px-5 py-4">
        <h4 className="text-[13.5px] font-semibold text-card-foreground">{t('assist.ws.status_title')}</h4>
        <ol className="mt-3" aria-label={t('assist.ws.status_title')}>
          <Stage state="done" title={t('assist.ws.status_submitted')} last={false}>
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="blue">{t('assist.receipt.submitted')}</StatusBadge>
              {t('assist.ws.status_submitted_at', { time: time(r.submittedAt) })}
            </span>
          </Stage>
          {consent && (
            <Stage state={s.decision ? 'now' : 'wait'} title={t('assist.ws.status_consent')} last={false}>
              {t('assist.receipt.awaiting_spousal_consent')}
            </Stage>
          )}
          <Stage state={!s.decision ? 'working' : decided ? 'done' : consent ? 'wait' : 'now'} title={t('assist.ws.status_review')} last={false}>
            {!s.decision ? (
              t('assist.receipt.deciding')
            ) : decided ? (
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="green">{t('assist.receipt.approved')}</StatusBadge>
                {t('assist.receipt.approved_body')}
              </span>
            ) : consent ? (
              t('assist.ws.status_review_after_consent')
            ) : (
              t('assist.receipt.in_review', { days: s.lookup?.processingDays ?? 0 })
            )}
          </Stage>
          <Stage state={decided ? 'now' : 'wait'} title={t('assist.ws.status_money')} last>
            {t(decided ? 'assist.ws.status_money_next' : 'assist.ws.status_money_after', { bank })}
          </Stage>
        </ol>
      </div>

      <Separator />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
        <Button type="button" variant="outline" onClick={onDone} className={PILL}>
          {t('assist.receipt.close')}
        </Button>
        <Button type="button" variant="link" onClick={() => void reset()} className={LINK}>
          {t('assist.receipt.new')}
        </Button>
      </div>
    </CardShell>
  )
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-card-foreground">{children}</dd>
    </div>
  )
}

/** One step of the request's status: done, happening now, being worked out, or still to come */
export function Stage({ state, title, last, children }: { state: 'done' | 'now' | 'working' | 'wait'; title: string; last: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0" aria-current={state === 'now' || state === 'working' ? 'step' : undefined}>
      {!last && <span aria-hidden className="absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px bg-border" />}
      <span
        aria-hidden
        className={cn(
          'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
          state === 'done' && 'bg-emerald-600 text-white dark:bg-emerald-500',
          (state === 'now' || state === 'working') && 'bg-accent text-accent-foreground ring-1 ring-ring/40',
          state === 'wait' && 'bg-muted text-muted-foreground',
        )}
      >
        {state === 'done' ? (
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        ) : state === 'working' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
        ) : state === 'now' ? (
          <Clock className="h-3.5 w-3.5" />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
        )}
      </span>
      <div className="min-w-0 pt-0.5" role={state === 'working' ? 'status' : undefined}>
        <p className={cn('text-[13.5px] font-semibold', state === 'wait' ? 'text-muted-foreground' : 'text-card-foreground')}>
          {title}
          <span className="sr-only">{`, ${t(`assist.ws.step_${state}`)}`}</span>
        </p>
        <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

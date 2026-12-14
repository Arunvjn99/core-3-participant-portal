import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Clock, Loader2, ShieldQuestion, OctagonPause } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { usd, txDate } from '@/features/transactions/tx/txData'
import { useAssistant, type Msg } from '../assistantStore'
import { Body, CardHeading, CardShell, DemoBadge, EstimateBadge, Fine, StatusBadge } from './parts'

type StoppedMsg = Extract<Msg, { type: 'stopped' }>

export interface PathLinks {
  manual: () => void
  support: () => void
}

/** A secondary action on a card: shadcn's outline button as a white pill */
const PILL = 'h-9 rounded-full px-4 text-[13px]'
/** A text link on a card */
const LINK = 'h-auto p-0 text-[13px] font-semibold'

/** Asks before reading a record that needs the participant's say-so; nothing is read until they allow it */
export function PermissionCard({ active }: { active: boolean }) {
  const { t } = useTranslation()
  const answer = useAssistant((x) => x.answerPermission)
  const id = useId()
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>
        <span className="flex items-center gap-2">
          <ShieldQuestion aria-hidden className="h-4 w-4 text-primary" />
          {t('assist.permission.title')}
        </span>
      </CardHeading>
      <Body className="mt-1.5">{t('assist.permission.body')}</Body>
      <Fine className="mt-1.5">{t('assist.permission.only')}</Fine>
      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={() => void answer(true)} className={PILL}>
            {t('assist.permission.allow')}
          </Button>
          <Button type="button" variant="link" onClick={() => void answer(false)} className={LINK}>
            {t('assist.permission.deny')}
          </Button>
        </div>
      )}
    </CardShell>
  )
}

/** The amount is outside what the plan allows: the range, and the participant's own next step. No amount is offered. */
export function RangeCard({ amount, status, active, links }: { amount: number; status: 'below' | 'above'; active: boolean; links: PathLinks }) {
  const { t } = useTranslation()
  const lookup = useAssistant((x) => x.loan.lookup)
  const setAmount = useAssistant((x) => x.setAmount)
  const [draft, setDraft] = useState('')
  const id = useId()
  if (!lookup) return null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(draft.replace(/[$,\s]/g, ''))
    if (Number.isFinite(n) && n > 0) setAmount(n)
  }
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>{t(`assist.range.title_${status}`, { amount: usd(amount) })}</CardHeading>
      <Body className="mt-1.5">{t('assist.range.body', { min: usd(lookup.minAmount), max: usd(lookup.maxAmount) })}</Body>
      {active && (
        <>
          <form onSubmit={submit} className="mt-3 flex items-end gap-2">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor={`${id}-amt`} className="text-[12px] font-semibold text-card-foreground">
                {t('assist.range.new_amount')}
              </Label>
              <Input
                id={`${id}-amt`}
                inputMode="decimal"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="h-10 rounded-xl text-[14px] font-semibold tabular-nums md:text-[14px]"
              />
            </div>
            <Button type="submit" variant="outline" disabled={!draft.trim()} className={cn(PILL, 'h-10')}>
              {t('assist.range.use')}
            </Button>
          </form>
          <OtherPaths links={links} task="loan" />
        </>
      )}
    </CardShell>
  )
}

/** The assistant stopped: why, in plain words, and the manual path and support */
export function StoppedCard({ msg, links }: { msg: StoppedMsg; links: PathLinks }) {
  const { t } = useTranslation()
  const id = useId()
  const stop = msg.stop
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
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>
        <span className="flex items-center gap-2">
          <OctagonPause aria-hidden className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          {t(stop.reason === 'not_available' ? 'assist.stop.title_unavailable' : 'assist.stop.title')}
        </span>
      </CardHeading>
      <Body className="mt-1.5">{body}</Body>
      <OtherPaths links={links} task="loan" primaryManual />
    </CardShell>
  )
}

export function OtherPaths({ links, task, primaryManual }: { links: PathLinks; task: 'loan' | 'withdrawal'; primaryManual?: boolean }) {
  const { t } = useTranslation()
  return (
    <>
      {!primaryManual && <Separator className="mt-3" />}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="button" variant={primaryManual ? 'outline' : 'link'} onClick={links.manual} className={primaryManual ? PILL : LINK}>
          {t(`assist.manual_${task}`)}
        </Button>
        <Button type="button" variant="link" onClick={links.support} className={LINK}>
          {t('assist.contact_support')}
        </Button>
      </div>
    </>
  )
}

/** The receipt for the one request created. It says Submitted; Approved only when the decision service says so. */
export function ReceiptCard({ onTrack }: { onTrack?: () => void }) {
  const { t } = useTranslation()
  const s = useAssistant((x) => x.loan)
  const reset = useAssistant((x) => x.resetLoan)
  const id = useId()
  const r = s.request
  if (!r) return null
  const q = r.payload.quote
  const submitted = new Date(r.submittedAt)
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id} aside={<DemoBadge />}>
        <span className="flex items-center gap-2">
          <CheckCircle2 aria-hidden className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" />
          {t('assist.receipt.title')}
        </span>
      </CardHeading>
      <p className="mt-1 text-[12.5px] text-muted-foreground">
        {t('assist.receipt.ref', { ref: r.ref, date: txDate(submitted, false), time: submitted.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })}
      </p>

      <Separator className="mt-3" />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 py-3 text-[13px]">
        <div>
          <dt className="text-muted-foreground">{t('assist.review.amount')}</dt>
          <dd className="font-semibold tabular-nums text-card-foreground">{usd(q.amount)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('assist.review.term')}</dt>
          <dd className="font-semibold text-card-foreground">{t('assist.term', { count: q.months / 12 })}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('assist.review.rate')}</dt>
          <dd className="font-semibold text-card-foreground">{t('assist.review.rate_value', { rate: `${q.ratePct}%` })}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('assist.review.payment')}</dt>
          <dd className="flex items-center gap-1.5 font-semibold tabular-nums text-card-foreground">
            {usd(q.perPaycheck, true)} <EstimateBadge className="px-1.5 py-0 text-[10px]" />
          </dd>
        </div>
      </dl>
      <Separator />

      <div className="mt-3 space-y-2 text-[13px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">{t('assist.receipt.status')}</span>
          <StatusBadge tone="blue">{t('assist.receipt.submitted')}</StatusBadge>
        </div>
        <div role="status" className="flex items-start gap-2">
          {!s.decision ? (
            <>
              <Loader2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
              <span className="text-muted-foreground">{t('assist.receipt.deciding')}</span>
            </>
          ) : s.decision === 'approved' ? (
            <>
              <StatusBadge tone="green">{t('assist.receipt.approved')}</StatusBadge>
              <span className="text-muted-foreground">{t('assist.receipt.approved_body')}</span>
            </>
          ) : (
            <>
              <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">{t(`assist.receipt.${s.decision}`)}</span>
            </>
          )}
        </div>
      </div>

      <Separator className="mt-3" />
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {onTrack && (
          <Button type="button" variant="link" onClick={onTrack} className={LINK}>
            {t('assist.receipt.close')}
          </Button>
        )}
        <Button type="button" variant="link" onClick={reset} className={LINK}>
          {t('assist.receipt.new')}
        </Button>
      </div>
    </CardShell>
  )
}

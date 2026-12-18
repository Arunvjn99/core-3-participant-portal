import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, FileSignature, HeartHandshake, Loader2, PenLine } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useProfileStore } from '@/features/profile/profileStore'
import { usd } from '@/features/transactions/tx/txData'
import { canConfirm, useAssistant } from '../assistantStore'
import { amountStatus, feesTotal, termsOf, type LoanTypeTerms } from '../services/planService'
import type { LoanType } from '../services/loanPlan'
import type { QuoteField } from '../services/quoteService'
import { CardHeading, CardShell, EstimateBadge, SourceTag, type Source } from './parts'

const pct = (n: number) => `${n}%`

/** How a changed figure is written, for "was …" */
function fmt(field: QuoteField, n: number, t: (k: string, o?: Record<string, unknown>) => string) {
  if (field === 'ratePct') return pct(n)
  if (field === 'months') return t('assist.term', { count: n / 12 })
  return usd(n, field !== 'amount')
}

/**
 * The one review for a loan, shown once the participant has made their choices. Each figure is tagged with where it
 * came from: the type, amount and term they chose, the plan's rules, what's on file, and estimates worked out by the
 * quote service. Type, amount and term stay editable; any change to them or to the rate asks for a fresh review (and
 * signature) before the request can be sent. Nothing is sent until they sign, tick the box and press Confirm.
 */
export function LoanReviewCard() {
  const { t } = useTranslation()
  const s = useAssistant((x) => x.loan)
  const { setAck, sign, confirm } = useAssistant.getState()
  const fullName = useProfileStore((p) => `${p.personal.firstName} ${p.personal.lastName}`.trim())
  const titleId = useId()
  const L = s.lookup
  if (!L || s.amount === undefined || s.months === undefined || !s.loanType) return null

  const q = s.quote
  const editable = s.stage === 'review'
  const busy = s.stage === 'confirming' || s.stage === 'submitting' || s.stage === 'checking'
  const sent = s.stage === 'receipt'
  const changed = (f: QuoteField) => s.changes?.list.find((c) => c.field === f)
  const was = (f: QuoteField) => {
    const c = changed(f)
    return c ? t('assist.review.was', { value: fmt(f, c.from, t) }) : undefined
  }
  const pay = t(`profile.d.payroll_${L.payFrequency}`)

  const missing = !s.ack ? 'ack' : L.signatureRequired && !s.signedAt ? 'sign' : null
  const buttonText =
    s.stage === 'confirming'
      ? t('assist.review.btn_checking_quote')
      : s.stage === 'submitting'
        ? t('assist.review.btn_submitting')
        : s.stage === 'checking'
          ? t('assist.review.btn_checking_status')
          : t('assist.review.confirm')

  return (
    <CardShell labelledBy={titleId}>
      <div className="px-4 pb-3 pt-4">
        <CardHeading id={titleId} aside={<EstimateBadge />}>
          {t('assist.review.title')}
        </CardHeading>
        <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t(sent ? 'assist.review.sub_sent' : 'assist.review.sub_picked')}</p>
      </div>

      {s.changes && (
        <div className="px-4 pb-3">
          <Alert variant="warning" role="status">
            <AlertTriangle aria-hidden className="h-4 w-4" />
            <AlertDescription className="text-[13px] leading-snug">
              {s.changes.reason === 'rate'
                ? t('assist.review.changed_rate', {
                    from: pct(changed('ratePct')?.from ?? 0),
                    to: pct(changed('ratePct')?.to ?? 0),
                    was: usd(changed('perPaycheck')?.from ?? 0, true),
                    now: usd(changed('perPaycheck')?.to ?? 0, true),
                  })
                : t('assist.review.changed_edit')}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <dl className="divide-y divide-border border-y border-border">
        <TypeRow type={s.loanType} types={L.types} editable={editable} />

        <AmountRow amount={s.amount} min={L.minAmount} max={L.maxAmount} editable={editable} was={was('amount')} />

        <TermRow months={s.months} terms={termsOf(L, s.loanType)} editable={editable} was={was('months')} />

        {q && (
          <Row label={t('assist.review.payment')} source="estimate" changed={!!was('perPaycheck')}>
            <Value strong>{usd(q.perPaycheck, true)}</Value>
            <Sub>{t('assist.review.payment_sub', { count: q.payments })}</Sub>
            <Sub>{t('assist.review.pay_schedule', { pay })}</Sub>
            <Sub>{t('assist.review.first_payment')}</Sub>
            {was('perPaycheck') && <Was>{was('perPaycheck')}</Was>}
          </Row>
        )}

        <Row label={t('assist.review.rate')} source="plan" changed={!!was('ratePct')}>
          <Value>{t('assist.review.rate_value', { rate: pct(q?.ratePct ?? L.ratePct) })}</Value>
          {q && <Sub>{t('assist.review.interest_sub', { amount: usd(q.totalInterest, true) })}</Sub>}
          {was('ratePct') && <Was>{was('ratePct')}</Was>}
        </Row>

        <Row label={t('assist.review.fees')} source="plan" changed={!!was('gross')}>
          <Value>{usd(feesTotal(L.fees), true)}</Value>
          {L.fees.map((f) => (
            <Sub key={f.id}>{t('assist.review.fee_item', { name: t(`assist.fee.${f.id}`), amount: usd(f.amount, true) })}</Sub>
          ))}
          {q && <Sub>{t('assist.review.fee_sub', { gross: usd(q.gross, true) })}</Sub>}
        </Row>

        <Row label={t('assist.review.paid_to')} source="on_file">
          <Value>{`${L.payout.bankName} ••${L.payout.last4}`}</Value>
          <Sub>{t('assist.review.paid_by', { days: L.processingDays })}</Sub>
        </Row>
      </dl>

      <div className="space-y-3.5 px-4 py-3.5">
        <div>
          <h4 className="text-[13px] font-semibold text-card-foreground">{t('assist.review.disclosures')}</h4>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] leading-snug text-muted-foreground marker:text-muted-foreground/60">
            {L.disclosures.map((d) => (
              <li key={d}>{t(`assist.disc.${d}`, { rate: pct(q?.ratePct ?? L.ratePct) })}</li>
            ))}
          </ul>
        </div>

        {L.signatureRequired && (
          <Step Icon={FileSignature} title={t('assist.sign.title')} done={!!s.signedAt}>
            <p>{t('assist.sign.body')}</p>
            {s.signedAt ? (
              <p className="mt-2 flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 aria-hidden className="h-4 w-4" />
                {t('assist.sign.signed', { name: fullName, time: new Date(s.signedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })}
              </p>
            ) : (
              <Button type="button" variant="outline" onClick={sign} disabled={!editable || !q} className="mt-2 h-9 rounded-full px-4 text-[13px]">
                <PenLine aria-hidden />
                {t('assist.sign.button', { name: fullName })}
              </Button>
            )}
          </Step>
        )}

        {L.spousalConsentRequired && (
          <Step Icon={HeartHandshake} title={t('assist.spouse.title')} done={false}>
            <p>{t('assist.spouse.body')}</p>
          </Step>
        )}

        {!sent && (
          <>
            <div className="flex items-start gap-2.5 border-t border-border pt-3">
              <Checkbox id={`${titleId}-ack`} checked={s.ack} disabled={!editable || !q} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
              <Label htmlFor={`${titleId}-ack`} className="text-[13px] font-normal leading-snug text-card-foreground">
                {t('assist.review.ack')}
              </Label>
            </div>

            {s.submitError === 'not_found' && (
              <Alert variant="warning">
                <AlertTriangle aria-hidden className="h-4 w-4" />
                <AlertDescription className="text-[13px] leading-snug">{t('assist.review.not_found')}</AlertDescription>
              </Alert>
            )}

            <div>
              <Button
                type="button"
                onClick={() => void confirm()}
                disabled={!canConfirm(s)}
                aria-busy={busy || undefined}
                aria-describedby={busy || missing ? `${titleId}-hint` : undefined}
                className="h-11 w-full rounded-full text-[14px] font-semibold"
              >
                {busy && <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />}
                {buttonText}
              </Button>
              {(busy || missing) && (
                <p id={`${titleId}-hint`} role={busy ? 'status' : undefined} className="mt-2 text-center text-[12px] leading-snug text-muted-foreground">
                  {busy ? t(`assist.review.busy_${s.stage}`) : t(`assist.review.missing_${missing}`)}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </CardShell>
  )
}

const CHANGED = 'bg-amber-50/80 dark:bg-amber-500/10'

export function Row({ label, source, changed, children }: { label: string; source: Source; changed?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex items-start justify-between gap-x-4 px-4 py-2', changed && CHANGED)}>
      <dt className="flex shrink-0 flex-col items-start">
        <span className="text-[13px] font-semibold text-card-foreground">{label}</span>
        <SourceTag source={source} />
      </dt>
      <dd className="flex min-w-0 flex-col items-end text-right">{children}</dd>
    </div>
  )
}

export const Value = ({ children, strong }: { children: ReactNode; strong?: boolean }) => (
  <span className={cn('text-card-foreground', strong ? 'text-[17px] font-bold tabular-nums' : 'text-[14px] font-semibold')}>{children}</span>
)
export const Sub = ({ children }: { children: ReactNode }) => <span className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{children}</span>
const Was = ({ children }: { children: ReactNode }) => <span className="mt-0.5 text-[12px] font-medium text-amber-800 dark:text-amber-300">{children}</span>

/** Edit, as a text link beside a figure */
export const EditLink = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <Button type="button" variant="link" onClick={onClick} aria-label={label} className="h-auto p-0 text-[13px] font-semibold">
    {children}
  </Button>
)

/** The amount, with Edit: a field that keeps what was typed until it is a valid amount */
function AmountRow({ amount, min, max, editable, was }: { amount: number; min: number; max: number; editable: boolean; was?: string }) {
  const { t } = useTranslation()
  const setAmount = useAssistant((x) => x.setAmount)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number((draft ?? '').replace(/[$,\s]/g, ''))
    const status = Number.isFinite(n) ? amountStatus(n, { minAmount: min, maxAmount: max }) : 'below'
    if (status !== 'ok') return setError(t('assist.review.amount_range', { min: usd(min), max: usd(max) }))
    setAmount(n)
    setDraft(null)
    setError(null)
  }

  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 px-4 py-2', was && CHANGED)}>
      <dt className="flex shrink-0 flex-col items-start">
        <Label htmlFor={draft !== null ? inputId : undefined} className="text-[13px] font-semibold leading-normal text-card-foreground">
          {t('assist.review.amount')}
        </Label>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value strong>{usd(amount)}</Value>
          {editable && draft === null && (
            <EditLink label={t('assist.review.edit_amount')} onClick={() => setDraft(String(amount))}>
              {t('tx.common.edit')}
            </EditLink>
          )}
        </span>
        <Sub>{t('assist.review.range', { min: usd(min), max: usd(max) })}</Sub>
        {was && <Was>{was}</Was>}
      </dd>
      {draft !== null && (
        <dd className="basis-full">
          <form onSubmit={submit} className="mt-2.5 flex flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1">
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-muted-foreground">
                  $
                </span>
                <Input
                  id={inputId}
                  autoFocus
                  inputMode="decimal"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    setError(null)
                  }}
                  aria-invalid={!!error || undefined}
                  aria-describedby={error ? `${inputId}-err` : undefined}
                  className="h-10 rounded-xl pl-7 text-[14px] font-semibold tabular-nums md:text-[14px]"
                />
              </div>
              {error && (
                <p id={`${inputId}-err`} role="alert" className="mt-1 text-[12px] font-medium text-destructive">
                  {error}
                </p>
              )}
            </div>
            <Button type="submit" variant="outline" className="h-10 rounded-full px-4 text-[13px]">
              {t('assist.review.update')}
            </Button>
            <Button
              type="button"
              variant="link"
              onClick={() => {
                setDraft(null)
                setError(null)
              }}
              className="h-10 px-1 text-[13px]"
            >
              {t('tx.common.cancel')}
            </Button>
          </form>
        </dd>
      )}
    </div>
  )
}

/** The loan type the participant picked, with Edit: the plan's types as a toggle group. A type whose terms don't include
 * the one on the review sends the chat back to ask for a term. */
function TypeRow({ type, types, editable }: { type: LoanType; types: LoanTypeTerms[]; editable: boolean }) {
  const { t } = useTranslation()
  const setType = useAssistant((x) => x.setType)
  const [editing, setEditing] = useState(false)
  const open = editing && editable
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 px-4 py-2">
      <dt className="flex shrink-0 flex-col items-start">
        <span className="text-[13px] font-semibold text-card-foreground">{t('assist.review.type')}</span>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value>{t(`assist.type.${type}`)}</Value>
          {editable && !open && (
            <EditLink label={t('assist.review.edit_type')} onClick={() => setEditing(true)}>
              {t('tx.common.edit')}
            </EditLink>
          )}
        </span>
      </dd>
      {open && (
        <dd className="mt-2.5 basis-full">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={type}
            onValueChange={(v) => {
              if (!v) return
              setType(v as LoanType)
              setEditing(false)
            }}
            aria-label={t('assist.review.type')}
            className="flex-wrap justify-start gap-1.5"
          >
            {types.map((x) => (
              <ToggleGroupItem key={x.id} value={x.id} className="rounded-full px-3 text-[12.5px]">
                {t('assist.review.type_option', { type: t(`assist.type.${x.id}`), count: Math.max(...x.termsMonths) / 12 })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button type="button" variant="link" onClick={() => setEditing(false)} className="mt-2 h-auto p-0 text-[13px] font-semibold">
            {t('assist.review.done')}
          </Button>
        </dd>
      )}
    </div>
  )
}

/** The term the participant picked, with Edit: the plan's terms as a toggle group, the review repricing as they change it */
function TermRow({ months, terms, editable, was }: { months: number; terms: number[]; editable: boolean; was?: string }) {
  const { t } = useTranslation()
  const setMonths = useAssistant((x) => x.setMonths)
  const [editing, setEditing] = useState(false)
  const open = editing && editable
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 px-4 py-2', was && CHANGED)}>
      <dt className="flex shrink-0 flex-col items-start">
        <span className="text-[13px] font-semibold text-card-foreground">{t('assist.review.term')}</span>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value>{t('assist.term', { count: months / 12 })}</Value>
          {editable && !open && (
            <EditLink label={t('assist.review.edit_term')} onClick={() => setEditing(true)}>
              {t('tx.common.edit')}
            </EditLink>
          )}
        </span>
        {was && <Was>{was}</Was>}
      </dd>
      {open && (
        <dd className="mt-2.5 basis-full">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={String(months)}
            // A second tap on the chosen term would clear it; a term stays chosen until another is picked
            onValueChange={(v) => v && setMonths(Number(v))}
            aria-label={t('assist.review.term')}
            className="flex-wrap justify-start gap-1.5"
          >
            {terms.map((m) => (
              <ToggleGroupItem key={m} value={String(m)} className="rounded-full px-3 text-[12.5px]">
                {t('assist.term', { count: m / 12 })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button type="button" variant="link" onClick={() => setEditing(false)} className="mt-2 h-auto p-0 text-[13px] font-semibold">
            {t('assist.review.done')}
          </Button>
        </dd>
      )}
    </div>
  )
}

/** A required step the plan adds (signature, spousal consent): shown, never skipped */
export function Step({ Icon, title, done, children }: { Icon: typeof FileSignature; title: string; done: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-xl border px-3.5 py-3 text-[13px] leading-snug',
        done ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-400/25 dark:bg-emerald-500/10' : 'border-border bg-muted/50',
      )}
    >
      <h4 className="flex items-center gap-2 text-[13px] font-semibold text-card-foreground">
        <Icon aria-hidden className="h-4 w-4 text-primary" />
        {title}
      </h4>
      <div className="mt-1 text-muted-foreground">{children}</div>
    </div>
  )
}

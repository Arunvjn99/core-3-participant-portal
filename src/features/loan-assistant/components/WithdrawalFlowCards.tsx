import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, ChevronRight, Clock, FileSignature, Infinity as AllIcon, Landmark, Loader2, Mail, PencilLine } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { txDate, usd } from '@/features/transactions/tx/txData'
import { WITHDRAWAL_PLAN, wdPresets, type WdPayment, type WdType } from '../services/withdrawalPlan'
import { typeRule, useWithdrawal, wdCanConfirm, wdQuoteOf } from '../withdrawalStore'
import { CardHeading, CardShell, DemoBadge, EstimateBadge, ResultHero, SourceTag, StatusBadge } from './parts'
import { EditLink, Row, Step, Sub, Value } from './LoanReviewCard'
import { Fact, Stage } from './LoanCards'
import { GlassChip } from './room'

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const money = (n: number) => usd(n, true)

/** The plan's withdrawal types, each with what's open to this participant. A closed one can still be tapped to hear why. */
export function WdTypesCard({ active }: { active: boolean }) {
  const { t } = useTranslation()
  const s = useWithdrawal((x) => x.wd)
  const choose = useWithdrawal((x) => x.chooseType)
  const id = useId()
  if (!s.lookup) return null
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>{t('assist.wd.types_title')}</CardHeading>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {s.lookup.types.map((x) => {
          const selected = s.type === x.id
          return (
            <li key={x.id}>
              <Button
                type="button"
                variant="outline"
                disabled={!active}
                aria-pressed={selected}
                onClick={() => choose(x.id)}
                className={cn(
                  'h-full w-full items-start justify-start gap-3 whitespace-normal rounded-xl px-3.5 py-3 text-left font-normal disabled:opacity-70',
                  selected && 'border-ring bg-accent',
                  !x.open && 'bg-muted/40',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-card-foreground">{t(`assist.wd.type.${x.id}`)}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{t(`assist.wd.type_desc.${x.id}`)}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {x.open ? (
                      <span className="text-[12.5px] font-semibold tabular-nums text-card-foreground">{t('assist.w.up_to', { amount: usd(x.max) })}</span>
                    ) : (
                      <StatusBadge tone="slate">{t('assist.w.not_open')}</StatusBadge>
                    )}
                  </span>
                </span>
                {active && <ChevronRight aria-hidden className="mt-0.5 text-muted-foreground" />}
              </Button>
            </li>
          )
        })}
      </ul>
    </CardShell>
  )
}

/** Amounts as quick replies: round figures within the type's limit, everything it allows, and Custom Amount */
export function WdAmountReplies({ onCustom }: { onCustom: () => void }) {
  const { t } = useTranslation()
  const s = useWithdrawal((x) => x.wd)
  const choose = useWithdrawal((x) => x.chooseAmount)
  const rule = typeRule(s, s.type)
  if (!rule) return null
  return (
    <div role="group" aria-label={t('assist.ws.amounts.label')} className="flex flex-wrap gap-2">
      {wdPresets(rule.max).map((n) => (
        <GlassChip key={n} agent="withdrawal" Icon={Banknote} onClick={() => choose(n)} className="tabular-nums">
          {usd(n)}
        </GlassChip>
      ))}
      <GlassChip agent="withdrawal" Icon={AllIcon} onClick={() => choose('entire')} className="tabular-nums">
        {t('assist.wd.entire', { amount: usd(rule.max) })}
      </GlassChip>
      <GlassChip agent="withdrawal" Icon={PencilLine} onClick={onCustom}>
        {t('assist.ws.amounts.custom')}
      </GlassChip>
    </div>
  )
}

/** How to be paid, as quick replies: to the bank on file by EFT, or a check to the address on file */
export function WdPaymentReplies() {
  const { t } = useTranslation()
  const s = useWithdrawal((x) => x.wd)
  const choose = useWithdrawal((x) => x.choosePayment)
  if (!s.lookup) return null
  const { bankName, last4 } = s.lookup.payout
  return (
    <div role="group" aria-label={t('assist.wd.payment_label')} className="flex flex-wrap gap-2">
      <GlassChip agent="withdrawal" Icon={Landmark} onClick={() => choose('eft')}>
        {t('assist.wd.pay_eft', { bank: `${bankName} ••${last4}` })}
      </GlassChip>
      <GlassChip agent="withdrawal" Icon={Mail} onClick={() => choose('check')}>
        {t('assist.wd.pay_check')}
      </GlassChip>
    </div>
  )
}

/** Where the money goes, in words */
function payTo(t: (k: string, o?: Record<string, unknown>) => string, payment: WdPayment, payout: { bankName: string; last4: string }, address: string) {
  return payment === 'eft' ? t('assist.wd.paid_eft', { bank: `${payout.bankName} ••${payout.last4}` }) : t('assist.wd.paid_check', { address: address || t('assist.wd.address_on_file') })
}

/**
 * The one estimate for a withdrawal. Type, amount and payment are the participant's and stay editable; the taxes and
 * fees come from the plan and update as they change. Each figure says where it came from. Nothing is sent until they
 * tick the box and press Confirm & Submit, and submitting isn't approval.
 */
export function WdReviewCard() {
  const { t } = useTranslation()
  const s = useWithdrawal((x) => x.wd)
  const { setAck, confirm } = useWithdrawal.getState()
  const titleId = useId()
  const L = s.lookup
  const q = wdQuoteOf(s)
  const rule = typeRule(s, s.type)
  if (!L || !q || !s.type || !s.payment || !rule) return null
  const editable = s.stage === 'review'
  const busy = s.stage === 'submitting'
  const sent = s.stage === 'receipt'
  const fee = q.paymentFee + q.withdrawalFee

  return (
    <CardShell labelledBy={titleId}>
      <div className="px-4 pb-3 pt-4">
        <CardHeading id={titleId} aside={<EstimateBadge />}>
          {t('assist.wd.review.title')}
        </CardHeading>
        <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t(sent ? 'assist.wd.review.sub_sent' : 'assist.wd.review.sub')}</p>
      </div>

      <dl className="divide-y divide-border border-y border-border">
        <TypeRow type={s.type} editable={editable} />
        <Row label={t('assist.wd.review.paid_as')} source="plan">
          <Value>{t('assist.wd.review.one_time')}</Value>
        </Row>
        <AmountRow amount={q.gross} max={rule.max} entire={!!s.entire} editable={editable} />
        <Row label={t('assist.wd.review.federal')} source="estimate">
          <Value>{`−${money(q.federal)}`}</Value>
          <Sub>{t('assist.wd.review.withheld', { pct: `${WITHDRAWAL_PLAN.federalPct}%` })}</Sub>
        </Row>
        <Row label={t('assist.wd.review.state')} source="estimate">
          <Value>{`−${money(q.state)}`}</Value>
          <Sub>{t('assist.wd.review.withheld', { pct: `${WITHDRAWAL_PLAN.statePct}%` })}</Sub>
        </Row>
        <Row label={t('assist.wd.review.fees')} source="plan">
          <Value>{`−${money(fee)}`}</Value>
          <Sub>{t(`assist.wd.review.fee_${s.payment}`, { amount: money(q.paymentFee) })}</Sub>
          <Sub>{t('assist.wd.review.fee_withdrawal', { amount: money(q.withdrawalFee) })}</Sub>
        </Row>
        <Row label={t('assist.wd.review.net')} source="estimate">
          <Value strong>{money(q.net)}</Value>
          <Sub>{t('assist.wd.review.net_sub')}</Sub>
        </Row>
        <PaymentRow payment={s.payment} editable={editable} />
        <Row label={t('assist.wd.review.sources')} source="plan">
          <Value>{t('assist.wd.review.pro_rata')}</Value>
          <Sub>{t('assist.wd.review.sources_sub', { count: WITHDRAWAL_PLAN.sources })}</Sub>
        </Row>
      </dl>

      <div className="space-y-3.5 px-4 py-3.5">
        <div>
          <h4 className="text-[13px] font-semibold text-card-foreground">{t('assist.review.disclosures')}</h4>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] leading-snug text-muted-foreground marker:text-muted-foreground/60">
            <li>{t('assist.wd.disc.penalty')}</li>
            <li>{t('assist.wd.disc.taxes')}</li>
            <li>{t('assist.wd.disc.no_repay')}</li>
            <li>{t('assist.wd.disc.not_approved')}</li>
          </ul>
        </div>

        <Step Icon={FileSignature} title={t('assist.wd.docs.title')} done={false}>
          <p>{t('assist.wd.docs.body')}</p>
          <ul className="mt-1.5 space-y-0.5">
            {WITHDRAWAL_PLAN.documents.map((d) => (
              <li key={d.id} className="font-medium text-card-foreground">
                {t(`assist.wd.docs.${d.id}`)}
                {d.optional && <span className="font-normal text-muted-foreground">{` ${t('assist.wd.docs.optional')}`}</span>}
              </li>
            ))}
          </ul>
        </Step>

        {!sent && (
          <>
            <div className="flex items-start gap-2.5 border-t border-border pt-3">
              <Checkbox id={`${titleId}-ack`} checked={s.ack} disabled={!editable} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
              <Label htmlFor={`${titleId}-ack`} className="text-[13px] font-normal leading-snug text-card-foreground">
                {t('assist.wd.review.ack')}
              </Label>
            </div>
            <div>
              <Button
                type="button"
                onClick={() => void confirm()}
                disabled={!wdCanConfirm(s)}
                aria-busy={busy || undefined}
                aria-describedby={busy || !s.ack ? `${titleId}-hint` : undefined}
                className="h-11 w-full rounded-full text-[14px] font-semibold"
              >
                {busy && <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />}
                {busy ? t('assist.review.btn_submitting') : t('assist.review.confirm')}
              </Button>
              {(busy || !s.ack) && (
                <p id={`${titleId}-hint`} role={busy ? 'status' : undefined} className="mt-2 text-center text-[12px] leading-snug text-muted-foreground">
                  {busy ? t('assist.wd.review.busy') : t('assist.wd.review.missing_ack')}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </CardShell>
  )
}

/** The type, with Edit: the open types as a toggle group */
function TypeRow({ type, editable }: { type: WdType; editable: boolean }) {
  const { t } = useTranslation()
  const types = useWithdrawal((x) => x.wd.lookup?.types ?? [])
  const setType = useWithdrawal((x) => x.setType)
  const [editing, setEditing] = useState(false)
  const open = editing && editable
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 px-4 py-2">
      <dt className="flex shrink-0 flex-col items-start">
        <span className="text-[13px] font-semibold text-card-foreground">{t('assist.wd.review.type')}</span>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value>{t(`assist.wd.type.${type}`)}</Value>
          {editable && !open && (
            <EditLink label={t('assist.wd.review.edit_type')} onClick={() => setEditing(true)}>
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
              setType(v as WdType)
              setEditing(false)
            }}
            aria-label={t('assist.wd.review.type')}
            className="flex-wrap justify-start gap-1.5"
          >
            {types
              .filter((x) => x.open)
              .map((x) => (
                <ToggleGroupItem key={x.id} value={x.id} className="rounded-full px-3 text-[12.5px]">
                  {t(`assist.wd.type.${x.id}`)}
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

/** The amount, with Edit: a field that keeps what was typed until it's within the plan */
function AmountRow({ amount, max, entire, editable }: { amount: number; max: number; entire: boolean; editable: boolean }) {
  const { t } = useTranslation()
  const setAmount = useWithdrawal((x) => x.setAmount)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const min = WITHDRAWAL_PLAN.minAmount

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number((draft ?? '').replace(/[$,\s]/g, ''))
    if (!Number.isFinite(n) || !setAmount(n)) return setError(t('assist.review.amount_range', { min: usd(min), max: usd(max) }))
    setDraft(null)
    setError(null)
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 px-4 py-2">
      <dt className="flex shrink-0 flex-col items-start">
        <Label htmlFor={draft !== null ? inputId : undefined} className="text-[13px] font-semibold leading-normal text-card-foreground">
          {t('assist.wd.review.amount')}
        </Label>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value strong>{money(amount)}</Value>
          {editable && draft === null && (
            <EditLink label={t('assist.review.edit_amount')} onClick={() => setDraft(String(amount))}>
              {t('tx.common.edit')}
            </EditLink>
          )}
        </span>
        <Sub>{entire ? t('assist.wd.review.entire') : t('assist.review.range', { min: usd(min), max: usd(max) })}</Sub>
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
            <Button type="button" variant="link" onClick={() => (setDraft(null), setError(null))} className="h-10 px-1 text-[13px]">
              {t('tx.common.cancel')}
            </Button>
          </form>
        </dd>
      )}
    </div>
  )
}

/** How the money is paid, with Edit: EFT to the bank on file or a check to the address on file */
function PaymentRow({ payment, editable }: { payment: WdPayment; editable: boolean }) {
  const { t } = useTranslation()
  const L = useWithdrawal((x) => x.wd.lookup)
  const setPayment = useWithdrawal((x) => x.setPayment)
  const [editing, setEditing] = useState(false)
  if (!L) return null
  const open = editing && editable
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 px-4 py-2">
      <dt className="flex shrink-0 flex-col items-start">
        <span className="text-[13px] font-semibold text-card-foreground">{t('assist.review.paid_to')}</span>
        <SourceTag source="choice" />
      </dt>
      <dd className="flex min-w-0 flex-1 flex-col items-end text-right">
        <span className="flex items-center gap-2">
          <Value>{payTo(t, payment, L.payout, L.address)}</Value>
          {editable && !open && (
            <EditLink label={t('assist.wd.review.edit_payment')} onClick={() => setEditing(true)}>
              {t('tx.common.edit')}
            </EditLink>
          )}
        </span>
        <Sub>{t('assist.wd.review.on_file')}</Sub>
      </dd>
      {open && (
        <dd className="mt-2.5 basis-full">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={payment}
            onValueChange={(v) => {
              if (!v) return
              setPayment(v as WdPayment)
              setEditing(false)
            }}
            aria-label={t('assist.review.paid_to')}
            className="flex-wrap justify-start gap-1.5"
          >
            <ToggleGroupItem value="eft" className="rounded-full px-3 text-[12.5px]">
              {t('assist.wd.method_eft')}
            </ToggleGroupItem>
            <ToggleGroupItem value="check" className="rounded-full px-3 text-[12.5px]">
              {t('assist.wd.method_check')}
            </ToggleGroupItem>
          </ToggleGroup>
        </dd>
      )}
    </div>
  )
}

/**
 * The receipt for the one request created, and where it stands: submitted, the forms to sign through Docusign, the
 * plan's review, then the money. It never says Approved.
 */
export function WdReceipt({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const s = useWithdrawal((x) => x.wd)
  const reset = useWithdrawal((x) => x.reset)
  const id = useId()
  const r = s.request
  if (!r || !s.lookup) return null
  const q = r.quote
  const to = payTo(t, r.payment, s.lookup.payout, s.lookup.address)
  return (
    <CardShell labelledBy={id}>
      <ResultHero tone="pending" Icon={Clock} id={id} title={t('assist.wd.receipt.title')} aside={<DemoBadge />}>
        {t('assist.receipt.ref', { ref: r.ref, date: txDate(new Date(r.submittedAt), false), time: time(r.submittedAt) })}
      </ResultHero>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border px-5 py-4 text-[13px] sm:grid-cols-3">
        <Fact label={t('assist.wd.review.type')}>{t(`assist.wd.type.${r.type}`)}</Fact>
        <Fact label={t('assist.wd.review.amount')}>{money(q.gross)}</Fact>
        <Fact label={t('assist.wd.receipt.taxes_fees')}>{`−${money(q.deductions)}`}</Fact>
        <Fact label={t('assist.wd.review.net')}>
          <span className="flex flex-wrap items-center gap-1.5">
            {money(q.net)} <EstimateBadge className="px-1.5 py-0 text-[10px]" />
          </span>
        </Fact>
        <Fact label={t('assist.review.paid_to')}>{to}</Fact>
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
          <Stage state="now" title={t('assist.wd.receipt.docs')} last={false}>
            {t('assist.wd.receipt.docs_body')}
          </Stage>
          <Stage state="wait" title={t('assist.ws.status_review')} last={false}>
            {t('assist.wd.receipt.review_body')}
          </Stage>
          <Stage state="wait" title={t('assist.ws.status_money')} last>
            {t('assist.wd.receipt.money_body', { to })}
          </Stage>
        </ol>
      </div>

      <Separator />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
        <Button type="button" variant="outline" onClick={onDone} className="h-10 rounded-full px-5 text-[13.5px]">
          {t('assist.receipt.close')}
        </Button>
        <Button type="button" variant="link" onClick={reset} className="h-auto p-0 text-[13px] font-semibold">
          {t('assist.receipt.new')}
        </Button>
      </div>
    </CardShell>
  )
}

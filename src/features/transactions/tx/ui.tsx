import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Copy, Info, Pencil } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, DIVIDE, HEADING, MUTED_TEXT, PILL_PRIMARY, PILL_SECONDARY, TEXT_LINK, CARD_TONES, choice } from '@/features/enrollment/enrollmentUi'
import { TransactionTimeline } from '../tracking/TransactionTimeline'
import { buildTimeline, type AlertChannel, type TrackedTransaction } from '../tracking/timeline'
import { useTransactionTracker } from '../tracking/trackerStore'
import { flowHome, useTxFlowStore, type TxFlowId } from './txFlowStore'
import { usd } from './txData'
import { toggleChip } from './txStyles'
import { FlowContext, pathOf, useTxStep, type TxFlowCtx, type TxStep } from './txStep'

/* ───────────────────────── Flow frame ───────────────────────── */

/**
 * The frame every transaction flow shares: a link back to the Transaction Center, the flow's title, a short stepper and
 * the current step. Steps are routes, so the browser's back button and a reload keep their place; answers live in the
 * flow's draft (`useTxFlow`), so leaving half way leaves a draft to resume.
 */
export function TxFlowLayout({ flow, steps }: { flow: TxFlowId; steps: TxStep[] }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const here = pathname.replace(/\/$/, '')
  const done = here.endsWith('/done')
  const found = steps.findIndex((s) => pathOf(flow, s) === here)
  const index = Math.max(0, found)
  const reach = useTxFlowStore((s) => s.reach)

  useEffect(() => {
    if (!done) reach(flow, index + 1, steps.length)
  }, [flow, index, steps.length, reach, done])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [here])

  const ctx = useMemo<TxFlowCtx>(
    () => ({
      flow,
      steps,
      index,
      next: () => navigate(pathOf(flow, steps[Math.min(index + 1, steps.length - 1)])),
      back: () => (index === 0 ? navigate(flowHome(flow).to) : navigate(pathOf(flow, steps[index - 1]))),
      goTo: (key) => {
        const s = steps.find((x) => x.key === key)
        if (s) navigate(pathOf(flow, s))
      },
      // The draft is cleared by the done screen, once the steps (and their guards) are gone
      finish: (trackedId) => navigate(`/transactions/${flow}/done`, { replace: true, state: { trackedId } }),
    }),
    [flow, steps, index, navigate],
  )

  return (
    <FlowContext.Provider value={ctx}>
      <div className="mx-auto w-full max-w-[760px] px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
        <Link to={flowHome(flow).to} className={cn(TEXT_LINK, 'text-[13px]')}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t(flowHome(flow).label)}
        </Link>
        <h1 className={cn('mt-3 text-[26px] font-bold leading-tight tracking-tight sm:text-[28px]', HEADING)}>{t(`tx.${flow}.title`)}</h1>
        {!done && <Stepper flow={flow} steps={steps} index={index} />}
        <div className="mt-6">
          <Outlet />
        </div>
      </div>
    </FlowContext.Provider>
  )
}

function Stepper({ flow, steps, index }: { flow: TxFlowId; steps: TxStep[]; index: number }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const label = (s: TxStep) => t(`tx.${flow}.steps.${s.key}`)
  return (
    <nav aria-label={t('tx.common.progress')} className="mt-5">
      {/* Phones: one line */}
      <p className="flex items-baseline justify-between text-[12px] sm:hidden">
        <span className={cn('font-semibold', HEADING)}>{label(steps[index])}</span>
        <span className={MUTED_TEXT}>{t('tx.common.step_of', { current: index + 1, total: steps.length })}</span>
      </p>
      {/* Wider screens: every step, earlier ones clickable */}
      <ol className="hidden items-center gap-2 sm:flex">
        {steps.map((s, i) => {
          const state = i < index ? 'done' : i === index ? 'current' : 'todo'
          const content = (
            <>
              <span
                aria-hidden
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                  state === 'done' && 'bg-emerald-500 text-white',
                  state === 'current' && 'bg-primary text-white dark:[background-color:color-mix(in_srgb,var(--color-primary)_78%,black)]',
                  state === 'todo' && 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 dark:bg-white/5 dark:text-slate-400 dark:ring-white/10',
                )}
              >
                {state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn('whitespace-nowrap text-[13px]', state === 'current' ? cn('font-semibold', HEADING) : MUTED_TEXT)}>{label(s)}</span>
            </>
          )
          return (
            <li key={s.key} className="flex min-w-0 items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' ? (
                <button type="button" onClick={() => navigate(pathOf(flow, s))} className="flex items-center gap-2 rounded-full hover:underline">
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-2">{content}</span>
              )}
              {i < steps.length - 1 && <span aria-hidden className={cn('h-px w-6 shrink-0 lg:w-10', i < index ? 'bg-emerald-400' : 'bg-slate-200 dark:bg-white/10')} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/* ───────────────────────── Step content ───────────────────────── */

/** The step's heading and one line on what it is for */
export function StepIntro({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="mb-5">
      <h2 className={cn('text-[20px] font-bold leading-snug tracking-tight', HEADING)}>{title}</h2>
      {sub && <p className={cn('mt-1 text-[14px] leading-relaxed', BODY_TEXT)}>{sub}</p>}
    </header>
  )
}

/** One flat card on a step, ringed like the pre-enrollment dashboard's with no drop shadow. Inside it, sections are
 *  split with hairlines, never with boxes in boxes. */
export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-[20px]', CARD_TONES.plain, 'p-5 sm:p-6', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h3 className={cn('text-[15px] font-bold', HEADING)}>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** A small label above a group of choices or a field */
export function FieldLabel({ children, htmlFor, id }: { children: ReactNode; htmlFor?: string; id?: string }) {
  const cls = cn('mb-2 block text-[13px] font-semibold', HEADING)
  return htmlFor ? (
    <label htmlFor={htmlFor} id={id} className={cls}>
      {children}
    </label>
  ) : (
    <p id={id} className={cls}>
      {children}
    </p>
  )
}

/** A pickable option: title, one line of detail, and a figure on the right */
export function ChoiceCard({
  selected,
  onSelect,
  title,
  desc,
  aside,
  asideSub,
  disabled,
  className,
}: {
  selected: boolean
  onSelect: () => void
  title: ReactNode
  desc?: ReactNode
  aside?: ReactNode
  asideSub?: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        choice(selected),
        'flex w-full items-start gap-3 p-4 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/70 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:ring-slate-200 dark:disabled:hover:ring-white/10',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ring-2',
          selected ? 'bg-primary ring-primary dark:bg-blue-400 dark:ring-blue-400' : 'bg-white ring-slate-300 dark:bg-transparent dark:ring-white/25',
        )}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[14px] font-semibold leading-snug', HEADING)}>{title}</span>
        {desc && <span className={cn('mt-0.5 block text-[13px] leading-snug', BODY_TEXT)}>{desc}</span>}
      </span>
      {(aside || asideSub) && (
        <span className="shrink-0 text-right">
          {aside && <span className={cn('block text-[14px] font-bold tabular-nums', HEADING)}>{aside}</span>}
          {asideSub && <span className={cn('block text-[12px]', MUTED_TEXT)}>{asideSub}</span>}
        </span>
      )}
    </button>
  )
}

/** A group of ChoiceCards that behaves as one radio group */
export function ChoiceGroup({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <div>
      <FieldLabel id={id}>{label}</FieldLabel>
      <div role="radiogroup" aria-labelledby={id} className={cn('grid gap-2.5', className)}>
        {children}
      </div>
    </div>
  )
}

/** Two or three short options side by side */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  hideLabel,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  hideLabel?: boolean
}) {
  const id = useId()
  return (
    <div>
      {!hideLabel && <FieldLabel id={id}>{label}</FieldLabel>}
      <div role="radiogroup" aria-labelledby={hideLabel ? undefined : id} aria-label={hideLabel ? label : undefined} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={toggleChip(value === o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Whole-dollar amount field with the allowed range under it */
export function MoneyField({
  label,
  value,
  onChange,
  min,
  max,
  hint,
  error,
  big,
}: {
  label: string
  value: number | undefined
  onChange: (v: number) => void
  min?: number
  max?: number
  hint?: ReactNode
  error?: string | null
  big?: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div
        className={cn(
          'flex items-center rounded-2xl bg-white px-4 ring-1 transition-shadow focus-within:ring-2 focus-within:ring-primary dark:bg-white/5',
          error ? 'ring-red-400 dark:ring-red-400/70' : 'ring-slate-200 dark:ring-white/15',
          big ? 'h-14' : 'h-12',
        )}
      >
        <span aria-hidden className={cn('font-semibold', MUTED_TEXT, big ? 'text-[22px]' : 'text-[16px]')}>
          $
        </span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={hintId}
          aria-invalid={!!error}
          value={value ? value.toLocaleString('en-US') : ''}
          onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, '').slice(0, 9)) || 0)}
          className={cn('w-full min-w-0 !bg-transparent [html[data-theme=dark]_&]:!bg-transparent pl-1 font-bold tabular-nums outline-none', HEADING, big ? 'text-[24px]' : 'text-[17px]')}
          placeholder="0"
        />
      </div>
      <p id={hintId} className={cn('mt-1.5 text-[12px]', error ? 'font-medium text-red-600 dark:text-red-300' : MUTED_TEXT)}>
        {error ?? hint ?? (min != null && max != null ? t('tx.common.between', { min: usd(min), max: usd(max) }) : null)}
      </p>
    </div>
  )
}

/** One line of help: an icon and sentence-case text, no box around it */
export function Note({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'good'; children: ReactNode; className?: string }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'good' ? CheckCircle2 : Info
  return (
    <p className={cn('flex items-start gap-2 text-[13px] leading-relaxed', BODY_TEXT, className)}>
      <Icon
        aria-hidden
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          tone === 'warn' ? 'text-amber-500' : tone === 'good' ? 'text-emerald-500' : 'text-primary dark:text-blue-300',
        )}
      />
      <span>{children}</span>
    </p>
  )
}

/** A checkbox the participant ticks to confirm something */
export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-slate-300 accent-[var(--color-primary)] dark:border-white/25"
      />
      <span className={cn('text-[14px] leading-snug', BODY_TEXT)}>{children}</span>
    </label>
  )
}

export interface ReviewRow {
  label: string
  value: ReactNode
  sub?: ReactNode
  /** Step key to jump back to */
  edit?: string
  strong?: boolean
}

/** Label and value rows split by hairlines, each with Edit back to its step */
export function ReviewList({ rows }: { rows: ReviewRow[] }) {
  const { t } = useTranslation()
  const { goTo } = useTxStep()
  return (
    <dl className={cn('divide-y', DIVIDE)}>
      {rows.map((r) => (
        <div key={r.label} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
          <dt className={cn('w-[42%] shrink-0 text-[13px]', MUTED_TEXT)}>{r.label}</dt>
          <dd className="min-w-0 flex-1 text-right">
            <span className={cn('block text-[14px] tabular-nums', HEADING, r.strong ? 'font-bold' : 'font-semibold')}>{r.value}</span>
            {r.sub && <span className={cn('block text-[12px]', MUTED_TEXT)}>{r.sub}</span>}
          </dd>
          {/* Rows without Edit keep an invisible copy so every value lines up */}
          <button
            type="button"
            onClick={r.edit ? () => goTo(r.edit!) : undefined}
            tabIndex={r.edit ? undefined : -1}
            aria-hidden={r.edit ? undefined : true}
            className={cn(TEXT_LINK, 'shrink-0 text-[13px]', !r.edit && 'invisible')}
            aria-label={r.edit ? t('tx.common.edit_item', { item: r.label }) : undefined}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            {t('tx.common.edit')}
          </button>
        </div>
      ))}
    </dl>
  )
}

/** Plain label and value rows, for figures that are not edited (fees, schedule) */
export function Rows({ rows, stack }: { rows: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: 'minus' }[]; /** Label above value on phones */ stack?: boolean }) {
  return (
    <dl className={cn('divide-y', DIVIDE)}>
      {rows.map((r, i) => (
        <div
          key={i}
          className={cn(
            'py-2.5 first:pt-0 last:pb-0',
            stack ? 'flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4' : 'flex items-baseline justify-between gap-4',
          )}
        >
          <dt className={cn('text-[13px]', r.strong ? cn('font-semibold', HEADING) : BODY_TEXT)}>{r.label}</dt>
          <dd className={cn('text-[14px] tabular-nums', stack ? 'sm:text-right' : 'text-right', HEADING, r.strong ? 'text-[16px] font-bold' : 'font-semibold')}>{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Pick a file or take a photo. Only the name is kept: files never leave the browser in this portal. */
export function FileDrop({
  label,
  hint,
  fileName,
  onFile,
  accept = 'application/pdf,image/*',
  capture,
}: {
  label: string
  hint?: string
  fileName?: string
  onFile: (name: string | undefined) => void
  accept?: string
  /** Opens the camera on phones */
  capture?: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  if (fileName) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/70 px-4 py-3 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-400/25">
        <span className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden />
          <span className={cn('truncate text-[14px] font-semibold', HEADING)}>{fileName}</span>
        </span>
        <button type="button" onClick={() => onFile(undefined)} className={cn(TEXT_LINK, 'shrink-0 text-[13px]')}>
          {t('tx.common.file_replace')}
        </button>
      </div>
    )
  }
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center transition-colors hover:border-primary hover:bg-blue-50/50 focus-within:ring-4 focus-within:ring-blue-300/70 dark:border-white/20 dark:bg-white/5 dark:hover:border-blue-400"
    >
      <span className={cn('text-[14px] font-semibold', HEADING)}>{label}</span>
      <span className={cn('text-[12px]', MUTED_TEXT)}>{hint ?? t('tx.common.file_hint')}</span>
      <input
        id={id}
        type="file"
        accept={accept}
        capture={capture ? 'environment' : undefined}
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0]?.name)}
      />
    </label>
  )
}

/** Back and Continue (or Submit) under the step */
export function StepActions({
  onNext,
  nextLabel,
  disabled,
  busy,
  hint,
}: {
  onNext: () => void
  nextLabel?: string
  disabled?: boolean
  busy?: boolean
  /** Why Continue is off, shown beside it */
  hint?: string | null
}) {
  const { t } = useTranslation()
  const { back, index } = useTxStep()
  return (
    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <button type="button" onClick={back} className={cn(PILL_SECONDARY, 'px-5')}>
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {index === 0 ? t('tx.common.cancel') : t('tx.common.back')}
      </button>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        {hint && disabled && <p className={cn('text-[12px] sm:text-right', MUTED_TEXT)}>{hint}</p>}
        <button type="button" onClick={onNext} disabled={disabled || busy} className={cn(PILL_PRIMARY, 'px-6')}>
          {busy ? t('tx.common.submitting') : (nextLabel ?? t('tx.common.continue'))}
        </button>
      </div>
    </div>
  )
}

/** Email and text alerts for a request's progress */
export function AlertOptIn({ value, onChange }: { value: AlertChannel[]; onChange: (v: AlertChannel[]) => void }) {
  const { t } = useTranslation()
  const toggle = (c: AlertChannel) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className={cn('text-[14px] font-semibold', HEADING)}>{t('tx.common.alerts_title')}</p>
        <p className={cn('text-[13px]', BODY_TEXT)}>{t('tx.common.alerts_sub')}</p>
      </div>
      <div className="flex gap-2" role="group" aria-label={t('tx.common.alerts_title')}>
        {(['email', 'text'] as const).map((c) => (
          <button key={c} type="button" aria-pressed={value.includes(c)} onClick={() => toggle(c)} className={toggleChip(value.includes(c))}>
            {value.includes(c) && <Check className="mr-1 h-3.5 w-3.5" aria-hidden />}
            {t(`tx.common.alerts_${c}`)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** What happens after submitting, with expected dates, before anything is sent */
export function NextSteps({ type, method }: { type: TrackedTransaction['type']; method?: TrackedTransaction['method'] }) {
  const [now] = useState(() => Date.now())
  const timeline = useMemo(() => buildTimeline({ id: 'preview', type, method, description: '', submittedAt: now }, now), [type, method, now])
  return <TransactionTimeline timeline={timeline} />
}

/* ───────────────────────── Done ───────────────────────── */

/** After submitting: the tracking number, where the request is and when it is expected, and where to follow it */
export function TxDone({ flow }: { flow: TxFlowId }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const reduce = useReducedMotion()
  const trackedId = (location.state as { trackedId?: string } | null)?.trackedId
  const clear = useTxFlowStore((s) => s.clear)
  const items = useTransactionTracker((s) => s.items)
  const tx = items.find((i) => i.id === trackedId) ?? items.find((i) => i.type === flow && !i.cancelledAt)
  const [copied, setCopied] = useState(false)
  // Just submitted: the request is tracked now, so its draft goes
  useEffect(() => {
    if (trackedId) clear(flow)
  }, [trackedId, flow, clear])
  const timeline = useMemo(() => (tx ? buildTimeline(tx) : null), [tx])
  const copy = useCallback(() => {
    if (!tx?.ref) return
    void navigator.clipboard?.writeText(tx.ref).then(() => setCopied(true))
  }, [tx])

  if (!tx || !timeline) {
    return (
      <Panel>
        <p className={cn('text-[14px]', BODY_TEXT)}>{t('tx.common.done_missing')}</p>
        <Link to={flowHome(flow).to} className={cn(PILL_PRIMARY, 'mt-4 px-6')}>
          {t(flowHome(flow).label)}
        </Link>
      </Panel>
    )
  }

  const channels = (tx.alerts ?? []).map((c) => t(`tx.common.alerts_${c}`).toLowerCase())
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
      <Panel>
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20">
            <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className={cn('text-[20px] font-bold leading-snug', HEADING)}>{t(`tx.${flow}.done_title`)}</h2>
            <p className={cn('mt-1 text-[14px] leading-relaxed', BODY_TEXT)}>
              {t(`tx.${flow}.done_sub`, { amount: tx.amount != null ? usd(tx.amount) : '' })}
            </p>
            {tx.ref && (
              <p className={cn('mt-3 flex flex-wrap items-center gap-x-2 text-[13px]', MUTED_TEXT)}>
                {t('tx.common.ref')}
                <span className={cn('font-mono text-[14px] font-bold tracking-wide', HEADING)}>{tx.ref}</span>
                <button type="button" onClick={copy} className={cn(TEXT_LINK, 'text-[13px]')}>
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                  {copied ? t('tx.common.copied') : t('tx.common.copy')}
                </button>
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 border-t border-slate-200/80 pt-5 dark:border-white/10">
          <h3 className={cn('mb-4 text-[15px] font-bold', HEADING)}>{t('tx.common.what_next')}</h3>
          <TransactionTimeline timeline={timeline} />
          {channels.length > 0 && (
            <Note tone="good" className="mt-5">
              {t('tx.common.alerts_on', { channels: channels.join(t('tx.common.and')) })}
            </Note>
          )}
        </div>
      </Panel>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => navigate(`/transactions/requests/${tx.id}`)} className={cn(PILL_PRIMARY, 'px-6')}>
          {t('tx.common.done_track')}
        </button>
        <button type="button" onClick={() => navigate('/dashboard')} className={cn(PILL_SECONDARY, 'px-5')}>
          {t('tx.common.done_dashboard')}
        </button>
      </div>
    </motion.div>
  )
}

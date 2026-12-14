import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Copy, Info, Pencil } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TransactionTimeline } from '../tracking/TransactionTimeline'
import { buildTimeline, type AlertChannel, type TrackedTransaction } from '../tracking/timeline'
import { useTransactionTracker } from '../tracking/trackerStore'
import { flowHome, useTxFlowStore, type TxFlowId } from './txFlowStore'
import { usd } from './txData'
import { FlowContext, pathOf, useTxStep, type TxFlowCtx, type TxStep } from './txStep'

/** Link buttons keep the portal's lighter blue on the dark theme */
const LINK = 'h-auto gap-1.5 p-0 text-[13px] font-semibold dark:text-blue-300'

/* ───────────────────────── Flow frame ───────────────────────── */

/**
 * The frame every transaction flow shares, built from shadcn/ui parts: a link back to the Transaction Center, the flow's title, a short stepper and
 * the current step. Steps are routes, so the browser's back button and a reload keep their place; answers live in the
 * flow's draft (`useTxFlow`), so leaving half way leaves a draft to resume.
 * `wide` lines the flow up with the portal's own page width, for flows whose steps use StepColumns; others stay in
 * one narrow column.
 */
export function TxFlowLayout({ flow, steps, wide }: { flow: TxFlowId; steps: TxStep[]; wide?: boolean }) {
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
      <div className={cn('mx-auto w-full pb-16 pt-5 sm:pt-8', !wide && 'max-w-[760px] px-4 sm:px-6')}>
        <Button asChild variant="link" className={LINK}>
          <Link to={flowHome(flow).to}>
            <ArrowLeft aria-hidden />
            {t(flowHome(flow).label)}
          </Link>
        </Button>
        <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-tight text-foreground sm:text-[28px]">{t(`tx.${flow}.title`)}</h1>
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
        <span className="font-semibold text-foreground">{label(steps[index])}</span>
        <span className="text-muted-foreground">{t('tx.common.step_of', { current: index + 1, total: steps.length })}</span>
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
                  state === 'current' && 'bg-primary text-primary-foreground dark:[background-color:color-mix(in_srgb,var(--color-primary)_78%,black)]',
                  state === 'todo' && 'border border-border bg-muted text-muted-foreground',
                )}
              >
                {state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn('whitespace-nowrap text-[13px]', state === 'current' ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{label(s)}</span>
            </>
          )
          return (
            <li key={s.key} className="flex min-w-0 items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' ? (
                <button type="button" onClick={() => navigate(pathOf(flow, s))} className="flex items-center gap-2 rounded-full hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-2">{content}</span>
              )}
              {i < steps.length - 1 && <span aria-hidden className={cn('h-px w-6 shrink-0 lg:w-10', i < index ? 'bg-emerald-400' : 'bg-border')} />}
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
      <h2 className="text-[20px] font-bold leading-snug tracking-tight text-foreground">{title}</h2>
      {sub && <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{sub}</p>}
    </header>
  )
}

/**
 * A step in two columns on large screens: what the participant fills in on the left, and the figures that go with it
 * on the right, staying in view while the form scrolls. Stacked on smaller screens, where `asideFirst` puts the
 * figures on top. `actions` (Back and Continue) sit under the form on large screens and under the figures on smaller
 * ones, so the figures are read before moving on.
 */
export function StepColumns({
  children,
  aside,
  actions,
  asideFirst,
}: {
  children: ReactNode
  aside: ReactNode
  actions?: ReactNode
  asideFirst?: boolean
}) {
  return (
    // The second row is flexible, so a side column taller than the form adds its height there, below the actions
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-6 lg:gap-y-0 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">{children}</div>
      <aside className={cn('min-w-0 space-y-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1', asideFirst && 'order-first lg:order-none')}>
        {aside}
      </aside>
      {actions && <div className="min-w-0 lg:col-start-1 lg:row-start-2">{actions}</div>}
    </div>
  )
}

/** One flat shadcn Card on a step, no drop shadow. Inside it, sections are split with a Separator, never boxes in boxes. */
export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('rounded-2xl p-5 sm:p-6', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h3 className="text-[15px] font-semibold text-card-foreground">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </Card>
  )
}

/** A small label above a group of choices or a field */
export function FieldLabel({ children, htmlFor, id }: { children: ReactNode; htmlFor?: string; id?: string }) {
  const cls = 'mb-2 block text-[13px] font-semibold leading-snug text-foreground'
  return htmlFor ? (
    <Label htmlFor={htmlFor} id={id} className={cls}>
      {children}
    </Label>
  ) : (
    <p id={id} className={cls}>
      {children}
    </p>
  )
}

/**
 * A pickable option inside a ChoiceGroup: a shadcn RadioGroupItem with its title, one line of detail and a figure on
 * the right, the whole card being its label. The chosen one takes the soft blue tint, never the solid primary fill.
 */
export function ChoiceCard({
  value,
  title,
  desc,
  aside,
  asideSub,
  disabled,
  className,
}: {
  value: string
  title: ReactNode
  desc?: ReactNode
  aside?: ReactNode
  asideSub?: ReactNode
  disabled?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <Label
      htmlFor={id}
      className={cn(
        'flex w-full cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4 font-normal leading-normal transition-colors hover:border-ring/60',
        'has-[[data-state=checked]]:border-ring has-[[data-state=checked]]:bg-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55 has-[:disabled]:hover:border-border',
        className,
      )}
    >
      <RadioGroupItem id={id} value={value} disabled={disabled} className="mt-0.5 focus-visible:ring-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-snug text-foreground">{title}</span>
        {desc && <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{desc}</span>}
      </span>
      {(aside || asideSub) && (
        <span className="shrink-0 text-right">
          {aside && <span className="block text-[14px] font-bold tabular-nums text-foreground">{aside}</span>}
          {asideSub && <span className="block text-[12px] text-muted-foreground">{asideSub}</span>}
        </span>
      )}
    </Label>
  )
}

/** ChoiceCards as one shadcn RadioGroup: arrow keys move between them, and the group is named by its label */
export function ChoiceGroup<T extends string>({
  label,
  value,
  onValueChange,
  children,
  className,
}: {
  label: string
  value: T | undefined
  onValueChange: (v: T) => void
  children: ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div>
      <FieldLabel id={id}>{label}</FieldLabel>
      <RadioGroup aria-labelledby={id} value={value ?? ''} onValueChange={(v) => onValueChange(v as T)} className={cn('gap-2.5', className)}>
        {children}
      </RadioGroup>
    </div>
  )
}

/** Two or three short options side by side, as a shadcn ToggleGroup that always keeps one on */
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
      <ToggleGroup
        type="single"
        variant="outline"
        value={value}
        onValueChange={(v) => v && onChange(v as T)}
        aria-labelledby={hideLabel ? undefined : id}
        aria-label={hideLabel ? label : undefined}
        className="flex-wrap justify-start gap-2"
      >
        {options.map((o) => (
          <ToggleGroupItem key={o.value} value={o.value} className="h-9 rounded-full px-4 text-[13px] font-semibold">
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** Whole-dollar amount in a shadcn Input, with the allowed range under it */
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
      <div className="relative">
        <span aria-hidden className={cn('pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground', big ? 'text-[22px]' : 'text-[16px]')}>
          $
        </span>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={hintId}
          aria-invalid={!!error}
          value={value ? value.toLocaleString('en-US') : ''}
          onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, '').slice(0, 9)) || 0)}
          placeholder="0"
          className={cn(
            'rounded-xl font-bold tabular-nums text-foreground',
            big ? 'h-14 pl-9 text-[24px] md:text-[24px]' : 'h-12 pl-8 text-[17px] md:text-[17px]',
            error && 'border-destructive focus-visible:ring-destructive',
          )}
        />
      </div>
      <p id={hintId} className={cn('mt-1.5 text-[12px]', error ? 'font-medium text-destructive dark:text-red-300' : 'text-muted-foreground')}>
        {error ?? hint ?? (min != null && max != null ? t('tx.common.between', { min: usd(min), max: usd(max) }) : null)}
      </p>
    </div>
  )
}

/** One line of help: an icon and sentence-case text, no box around it */
export function Note({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'good'; children: ReactNode; className?: string }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'good' ? CheckCircle2 : Info
  return (
    <p className={cn('flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground', className)}>
      <Icon
        aria-hidden
        className={cn('mt-0.5 h-4 w-4 shrink-0', tone === 'warn' ? 'text-amber-500' : tone === 'good' ? 'text-emerald-500' : 'text-primary dark:text-blue-300')}
      />
      <span>{children}</span>
    </p>
  )
}

/** A shadcn Checkbox the participant ticks to confirm something, with its Label */
export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3 py-1.5">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5 h-[18px] w-[18px] dark:border-blue-400 dark:data-[state=checked]:bg-blue-500" />
      <Label htmlFor={id} className="cursor-pointer text-[14px] font-normal leading-snug text-foreground">
        {children}
      </Label>
    </div>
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
    <dl className="divide-y divide-border">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
          <dt className="w-[42%] shrink-0 text-[13px] text-muted-foreground">{r.label}</dt>
          <dd className="min-w-0 flex-1 text-right">
            <span className={cn('block text-[14px] tabular-nums text-foreground', r.strong ? 'font-bold' : 'font-semibold')}>{r.value}</span>
            {r.sub && <span className="block text-[12px] text-muted-foreground">{r.sub}</span>}
          </dd>
          {/* Rows without Edit keep an invisible copy so every value lines up */}
          <Button
            type="button"
            variant="link"
            onClick={r.edit ? () => goTo(r.edit!) : undefined}
            tabIndex={r.edit ? undefined : -1}
            aria-hidden={r.edit ? undefined : true}
            aria-label={r.edit ? t('tx.common.edit_item', { item: r.label }) : undefined}
            className={cn(LINK, 'shrink-0 [&_svg]:size-3.5', !r.edit && 'invisible')}
          >
            <Pencil aria-hidden />
            {t('tx.common.edit')}
          </Button>
        </div>
      ))}
    </dl>
  )
}

/** Plain label and value rows, for figures that are not edited (fees, schedule) */
export function Rows({ rows, stack }: { rows: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: 'minus' }[]; /** Label above value on phones */ stack?: boolean }) {
  return (
    <dl className="divide-y divide-border">
      {rows.map((r, i) => (
        <div
          key={i}
          className={cn(
            'py-2.5 first:pt-0 last:pb-0',
            stack ? 'flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4' : 'flex items-baseline justify-between gap-4',
          )}
        >
          <dt className={cn('text-[13px]', r.strong ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{r.label}</dt>
          <dd className={cn('text-[14px] tabular-nums text-foreground', stack ? 'sm:text-right' : 'text-right', r.strong ? 'text-[16px] font-bold' : 'font-semibold')}>{r.value}</dd>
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
      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-400/25 dark:bg-emerald-500/10">
        <span className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden />
          <span className="truncate text-[14px] font-semibold text-foreground">{fileName}</span>
        </span>
        <Button type="button" variant="link" onClick={() => onFile(undefined)} className={cn(LINK, 'shrink-0')}>
          {t('tx.common.file_replace')}
        </Button>
      </div>
    )
  }
  return (
    <Label
      htmlFor={id}
      className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-muted/40 px-4 py-6 text-center font-normal leading-normal transition-colors hover:border-ring hover:bg-accent/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
    >
      <span className="text-[14px] font-semibold text-foreground">{label}</span>
      <span className="text-[12px] text-muted-foreground">{hint ?? t('tx.common.file_hint')}</span>
      <input
        id={id}
        type="file"
        accept={accept}
        capture={capture ? 'environment' : undefined}
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0]?.name)}
      />
    </Label>
  )
}

/** Back and Continue (or Submit) under the step: an outline Button and the step's one primary Button */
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
      <Button type="button" variant="outline" onClick={back} className="h-11 rounded-full px-5 text-[14px] font-semibold">
        <ArrowLeft aria-hidden />
        {index === 0 ? t('tx.common.cancel') : t('tx.common.back')}
      </Button>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        {hint && disabled && <p className="text-[12px] text-muted-foreground sm:text-right">{hint}</p>}
        <Button type="button" onClick={onNext} disabled={disabled || busy} className="h-11 rounded-full px-6 text-[14px] font-semibold">
          {busy ? t('tx.common.submitting') : (nextLabel ?? t('tx.common.continue'))}
        </Button>
      </div>
    </div>
  )
}

/** Email and text alerts for a request's progress, as a shadcn ToggleGroup where each can be on or off */
export function AlertOptIn({ value, onChange }: { value: AlertChannel[]; onChange: (v: AlertChannel[]) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[14px] font-semibold text-foreground">{t('tx.common.alerts_title')}</p>
        <p className="text-[13px] text-muted-foreground">{t('tx.common.alerts_sub')}</p>
      </div>
      <ToggleGroup type="multiple" variant="outline" value={value} onValueChange={(v) => onChange(v as AlertChannel[])} aria-label={t('tx.common.alerts_title')} className="gap-2">
        {(['email', 'text'] as const).map((c) => (
          <ToggleGroupItem key={c} value={c} className="h-9 rounded-full px-4 text-[13px] font-semibold [&_svg]:size-3.5">
            {value.includes(c) && <Check aria-hidden />}
            {t(`tx.common.alerts_${c}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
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
        <p className="text-[14px] text-muted-foreground">{t('tx.common.done_missing')}</p>
        <Button asChild className="mt-4 h-11 rounded-full px-6 text-[14px] font-semibold">
          <Link to={flowHome(flow).to}>{t(flowHome(flow).label)}</Link>
        </Button>
      </Panel>
    )
  }

  const channels = (tx.alerts ?? []).map((c) => t(`tx.common.alerts_${c}`).toLowerCase())
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
      <Panel>
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-bold leading-snug text-foreground">{t(`tx.${flow}.done_title`)}</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{t(`tx.${flow}.done_sub`, { amount: tx.amount != null ? usd(tx.amount) : '' })}</p>
            {tx.ref && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 text-[13px] text-muted-foreground">
                {t('tx.common.ref')}
                <span className="font-mono text-[14px] font-bold tracking-wide text-foreground">{tx.ref}</span>
                <Button type="button" variant="link" onClick={copy} className={cn(LINK, '[&_svg]:size-3.5')}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? t('tx.common.copied') : t('tx.common.copy')}
                </Button>
              </p>
            )}
          </div>
        </div>
        <Separator className="my-5" />
        <h3 className="mb-4 text-[15px] font-semibold text-foreground">{t('tx.common.what_next')}</h3>
        <TransactionTimeline timeline={timeline} />
        {channels.length > 0 && (
          <Note tone="good" className="mt-5">
            {t('tx.common.alerts_on', { channels: channels.join(t('tx.common.and')) })}
          </Note>
        )}
      </Panel>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button type="button" onClick={() => navigate(`/transactions/requests/${tx.id}`)} className="h-11 rounded-full px-6 text-[14px] font-semibold">
          {t('tx.common.done_track')}
        </Button>
        <Button type="button" variant="outline" onClick={() => navigate('/dashboard')} className="h-11 rounded-full px-5 text-[14px] font-semibold">
          {t('tx.common.done_dashboard')}
        </Button>
      </div>
    </motion.div>
  )
}

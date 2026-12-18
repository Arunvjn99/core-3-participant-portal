import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { HEADING } from '@/features/enrollment/enrollmentUi'
import { CLASS_DOT, SPARE_DOT, classLabel } from './assetClasses'

/**
 * The Investments page's building blocks below the banner, in the CORE 2.0 portfolio page's plain style: a title with
 * no badge, one segmented track for every period or scenario, grey tiles for the figures that matter, and tables with
 * a grey header row. Cards stay flat: a 1px ring and no shadow.
 */

/** A section's title, a line under it, and anything that belongs on its right */
export function InvHeader({ title, sub, right, id, className }: { title: string; sub?: ReactNode; right?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3', className)}>
      <div className="min-w-0">
        <h2 id={id} className={cn('text-[18px] font-semibold tracking-[-0.01em]', HEADING)}>
          {title}
        </h2>
        {sub && <p className="mt-1 text-[13.5px] leading-snug text-slate-600 dark:text-slate-300">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

/**
 * Choices on one grey track, the chosen one a white tile, never solid blue. Arrow keys move between them. `fill`
 * shares the track's width among the choices on phones; `pairs` puts long choices two to a row there.
 */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  label,
  fill,
  pairs,
  className,
}: {
  options: { key: K; label: string }[]
  value: K
  onChange: (key: K) => void
  label: string
  fill?: boolean
  pairs?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step === undefined) return
    e.preventDefault()
    const i = options.findIndex((o) => o.key === value)
    const next = options[(i + step + options.length) % options.length].key
    onChange(next)
    ref.current?.querySelector<HTMLButtonElement>(`[data-key="${next}"]`)?.focus()
  }
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className={cn('gap-0.5 rounded-xl bg-slate-100 p-1 sm:flex sm:flex-wrap sm:gap-1 dark:bg-white/[0.06]', pairs ? 'grid grid-cols-2' : 'flex', className)}
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          data-key={o.key}
          aria-checked={value === o.key}
          tabIndex={value === o.key ? 0 : -1}
          onClick={() => onChange(o.key)}
          className={cn(
            'min-h-9 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:min-w-[60px] sm:flex-none sm:px-4',
            fill && 'min-w-0 flex-1 px-1',
            value === o.key
              ? 'bg-white text-slate-900 ring-1 ring-slate-900/[0.08] dark:bg-white/[0.12] dark:text-white dark:ring-white/10'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A figure on a grey tile: what it is, the figure, and anything under it (a status, a note) */
export function StatTile({ label, lead, value, after, children, className }: { label: ReactNode; lead?: ReactNode; value: ReactNode; after?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 rounded-xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200/70 dark:bg-white/[0.04] dark:ring-white/10', className)}>
      <p className="flex items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
        {lead}
        <span className="min-w-0 leading-snug">{label}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span className="text-[24px] font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">{value}</span>
        {after}
      </p>
      {children}
    </div>
  )
}

/** An asset class with its dot in the pie's colour */
export function ClassName({ cls, className }: { cls: string; className?: string }) {
  const { t } = useTranslation()
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: CLASS_DOT[cls] ?? SPARE_DOT }} />
      {classLabel(t, cls)}
    </span>
  )
}

/** A soft status pill: green for good news, amber for a nudge, red for a worry */
export function Tag({ tone, children, className }: { tone: 'good' | 'warn' | 'bad' | 'info'; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium',
        tone === 'good' && 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
        tone === 'warn' && 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
        tone === 'bad' && 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200',
        tone === 'info' && 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200',
        className,
      )}
    >
      {children}
    </span>
  )
}

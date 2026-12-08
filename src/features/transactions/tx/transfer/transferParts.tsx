import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { HEADING, MUTED_TEXT } from '@/features/enrollment/enrollmentUi'
import { FieldLabel } from '../ui'

/** Options of a native select read well in dark mode too (the browser paints the open list) */
const OPTION_TONE = '[&_option]:text-slate-900 dark:[&_option]:bg-slate-900 dark:[&_option]:text-white dark:[&_optgroup]:bg-slate-900 dark:[&_optgroup]:text-slate-300'

export interface FundGroup {
  label: string
  options: { value: string; label: string }[]
}

/** A compact fund picker: a native select with funds grouped by asset class, and one line under it */
export function FundSelect({
  label,
  value,
  onChange,
  groups,
  placeholder,
  detail,
  hideLabel,
  small,
  icon,
}: {
  label: string
  value: string
  onChange: (ticker: string) => void
  groups: FundGroup[]
  placeholder?: string
  detail?: ReactNode
  hideLabel?: boolean
  small?: boolean
  icon?: ReactNode
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      {!hideLabel && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <div
        className={cn(
          'relative flex items-center rounded-2xl bg-white ring-1 ring-slate-200 transition-shadow focus-within:ring-2 focus-within:ring-primary dark:bg-white/5 dark:ring-white/15',
          small ? 'h-10' : 'h-12',
        )}
      >
        {icon && <span className="pointer-events-none absolute left-3.5 flex text-primary dark:text-blue-300">{icon}</span>}
        <select
          id={id}
          aria-label={hideLabel ? label : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'h-full w-full min-w-0 cursor-pointer appearance-none truncate rounded-2xl !bg-transparent [html[data-theme=dark]_&]:!bg-transparent pr-10 font-semibold outline-none',
            icon ? 'pl-10' : 'pl-4',
            small ? 'text-[13px]' : 'text-[14px]',
            value ? HEADING : MUTED_TEXT,
            OPTION_TONE,
          )}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown aria-hidden className={cn('pointer-events-none absolute right-4 h-4 w-4', MUTED_TEXT)} />
      </div>
      {detail && <p className={cn('mt-1.5 text-[12px]', MUTED_TEXT)}>{detail}</p>}
    </div>
  )
}

/** Whole-percent field, 0 to 100 */
export function PercentInput({
  id,
  value,
  onChange,
  ariaLabel,
  describedBy,
  big,
}: {
  id?: string
  value: number
  onChange: (v: number) => void
  ariaLabel?: string
  describedBy?: string
  big?: boolean
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center rounded-2xl bg-white ring-1 ring-slate-200 transition-shadow focus-within:ring-2 focus-within:ring-primary dark:bg-white/5 dark:ring-white/15',
        big ? 'h-12 w-40 px-4' : 'h-10 w-[84px] px-3',
      )}
    >
      <input
        id={id}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value ? String(value) : ''}
        onChange={(e) => onChange(Math.min(100, Number(e.target.value.replace(/[^\d]/g, '').slice(0, 3)) || 0))}
        className={cn('w-full min-w-0 !bg-transparent [html[data-theme=dark]_&]:!bg-transparent font-bold tabular-nums outline-none', HEADING, big ? 'text-[17px]' : 'text-right text-[15px]')}
      />
      <span aria-hidden className={cn('pl-1 font-semibold', MUTED_TEXT, big ? 'text-[16px]' : 'text-[14px]')}>
        %
      </span>
    </div>
  )
}

/** Two values with an arrow between them (fund names, or an old and a new share); screen readers hear "A to B" */
export function FromTo({ from, to }: { from: ReactNode; to: ReactNode }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5">
      <span>{from}</span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" />
      <span className="sr-only">{t('tx.transfer.to_sr')}</span>
      <span>{to}</span>
    </span>
  )
}

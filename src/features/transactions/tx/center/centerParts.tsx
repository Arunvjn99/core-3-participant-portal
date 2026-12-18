import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'

const ease = [0.22, 1, 0.36, 1] as const

/**
 * Card surfaces copied from the post-enrollment dashboard's CARD_TONES, so the Transaction Center wears the same
 * subtle washes in light and dark. Like the pre-enrollment dashboard, cards are flat: a 1px ring and no drop shadow.
 */
const TONES = {
  plain: 'bg-surface-card ring-1 ring-slate-200/70 dark:ring-white/10',
  /** The Enrich card's cyan and periwinkle wash */
  blue: 'bg-[radial-gradient(90%_120%_at_0%_0%,#D9F3FF_0%,rgba(217,243,255,0)_60%),radial-gradient(70%_130%_at_100%_100%,#DCE1FB_0%,rgba(220,225,251,0)_65%),linear-gradient(#F8F9FE,#F8F9FE)] ring-1 ring-slate-200/70 dark:bg-[radial-gradient(90%_120%_at_0%_0%,#12305C_0%,rgba(18,48,92,0)_60%),radial-gradient(70%_130%_at_100%_100%,#262F86_0%,rgba(38,47,134,0)_65%),linear-gradient(#0B1436,#0B1436)] dark:ring-white/10',
  /** The banner's soft green corner */
  green: 'bg-[radial-gradient(80%_120%_at_100%_100%,#EFFAF2_0%,rgba(239,250,242,0)_50%),linear-gradient(#FFFFFF,#FFFFFF)] ring-1 ring-slate-200/70 dark:bg-[radial-gradient(80%_120%_at_100%_100%,rgba(18,63,70,0.45)_0%,rgba(18,63,70,0)_50%),linear-gradient(#0B1436,#0B1436)] dark:ring-white/10',
  /** The "Learn more about the plan" green and amber wash */
  warm: 'bg-[radial-gradient(70%_120%_at_0%_0%,#F1FAF5_0%,rgba(241,250,245,0)_50%),radial-gradient(60%_120%_at_100%_0%,#FFF3DC_0%,rgba(255,243,220,0)_60%),linear-gradient(#F8F9FE,#F8F9FE)] ring-1 ring-slate-200/70 dark:bg-[radial-gradient(70%_120%_at_0%_0%,rgba(16,185,129,0.07)_0%,rgba(16,185,129,0)_50%),radial-gradient(60%_120%_at_100%_0%,rgba(245,158,11,0.14)_0%,rgba(245,158,11,0)_60%),linear-gradient(#0B1436,#0B1436)] dark:ring-white/10',
  /** Loans and Withdrawals' Loan card: a faint periwinkle corner on the card's own surface */
  loan: 'bg-[radial-gradient(75%_110%_at_100%_0%,#ECEFFF_0%,rgba(236,239,255,0)_62%),linear-gradient(var(--surface-card),var(--surface-card))] ring-1 ring-slate-200/70 dark:bg-[radial-gradient(75%_110%_at_100%_0%,rgba(99,102,241,0.16)_0%,rgba(99,102,241,0)_62%),linear-gradient(var(--surface-card),var(--surface-card))] dark:ring-white/10',
  /** Its Withdrawal card: the same corner in a faint sky blue */
  withdrawal: 'bg-[radial-gradient(75%_110%_at_100%_0%,#E6F4FB_0%,rgba(230,244,251,0)_62%),linear-gradient(var(--surface-card),var(--surface-card))] ring-1 ring-slate-200/70 dark:bg-[radial-gradient(75%_110%_at_100%_0%,rgba(56,189,248,0.13)_0%,rgba(56,189,248,0)_62%),linear-gradient(var(--surface-card),var(--surface-card))] dark:ring-white/10',
} as const

export type CenterTone = keyof typeof TONES

/** The dashboard's card: a plain or softly washed surface with a 1px ring and no shadow, fades up into view */
export function CenterCard({
  children,
  className,
  noPadding,
  id,
  tone = 'plain',
}: {
  children: ReactNode
  className?: string
  noPadding?: boolean
  id?: string
  tone?: CenterTone
}) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      id={id}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, ease }}
      className={cn('min-w-0 rounded-[20px]', TONES[tone], !noPadding && 'p-5 sm:p-6', className)}
    >
      {children}
    </motion.section>
  )
}

/** Card title with the pre-enrollment dashboard's soft round icon badge, and anything on the right (a switch, a count,
 *  a button). The badge is soft so it never competes with the buttons. */
export function CenterCardHeader({ Icon, title, right, className }: { Icon: LucideIcon; title: string; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCE7FD] text-[#1D4ED8] dark:bg-[#1B2A55] dark:text-[#93B4FF]">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <h2 className={cn('text-[16px] font-bold', HEADING)}>{title}</h2>
      </div>
      {right}
    </div>
  )
}

/** A whole-row link to start something: round icon, title, one line, chevron */
export function ActionRow({ Icon, title, line, aside, onClick }: { Icon: LucideIcon; title: string; line: string; aside?: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-slate-900/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-6 dark:hover:bg-white/5"
    >
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20"
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[14px] font-bold', HEADING)}>{title}</span>
        <span className={cn('mt-0.5 block text-[13px] leading-snug', BODY_TEXT)}>{line}</span>
      </span>
      {aside}
      <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  )
}

/** Small status pill */
export function StatusPill({ tone, children }: { tone: 'blue' | 'green' | 'amber' | 'slate'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1',
        tone === 'blue' && 'bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/30',
        tone === 'green' && 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30',
        tone === 'amber' && 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/30',
        tone === 'slate' && 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15',
      )}
    >
      {children}
    </span>
  )
}

/** A yes or no line under something, for Cancel and Discard: the safe choice first, the red one second */
export function ConfirmLine({ text, keep, yes, onKeep, onYes }: { text: string; keep: string; yes: string; onKeep: () => void; onYes: () => void }) {
  return (
    <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-dashed border-slate-200 pt-3 dark:border-white/10">
      <p className={cn('text-[13px] font-medium', HEADING)}>{text}</p>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onKeep} className={cn(PILL_SECONDARY, 'h-9 px-4 text-[13px]')}>
          {keep}
        </button>
        <button
          type="button"
          onClick={onYes}
          className="inline-flex h-9 items-center rounded-full bg-red-600 px-4 text-[13px] font-semibold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-300/60"
        >
          {yes}
        </button>
      </div>
    </div>
  )
}

import { cn } from '@/lib/cn'
import { toggleChip } from '@/features/transactions/tx/txStyles'

/** Your Investments' small choice chips (periods, scenarios): the soft tint and blue ring when chosen, never solid blue */
export const smallChip = (active: boolean) => cn(toggleChip(active), 'min-h-[32px] px-3 text-[12px]')

/** A section's one-line subtitle under its card header */
export const SECTION_SUB = '-mt-2 mb-4 text-[13px] text-slate-600 dark:text-slate-300'

/** Inputs and tables inside the cards: rounded, hairline edges, no shadows */
export const FIELD =
  'h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:ring-blue-500/30'
export const TABLE_WRAP = 'overflow-x-auto rounded-xl ring-1 ring-slate-200/70 dark:ring-white/10'
export const TABLE_HEAD = 'bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/[0.04] dark:text-slate-400'

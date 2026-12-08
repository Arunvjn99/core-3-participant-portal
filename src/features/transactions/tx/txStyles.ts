import { cn } from '@/lib/cn'

/**
 * A choice in a row of pills: a switch, a tab or a filter. The selected one reads as a soft blue tint with a blue ring,
 * the same as a chosen tile, so it never looks like the screen's one solid blue primary button.
 */
export const toggleChip = (active: boolean) =>
  cn(
    'inline-flex min-h-[36px] items-center justify-center rounded-full px-3.5 text-[13px] font-semibold ring-1 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/70',
    active
      ? 'bg-blue-50 text-blue-800 ring-blue-300 dark:bg-blue-500/15 dark:text-blue-100 dark:ring-blue-400/40'
      : 'bg-white text-slate-700 ring-slate-200 hover:ring-blue-300 dark:bg-white/5 dark:text-slate-200 dark:ring-white/10 dark:hover:ring-blue-400/50',
  )

/** The count inside a tab pill, tinted to match the tab's state */
export const chipCount = (active: boolean) =>
  cn('rounded-full px-1.5 text-[11px] tabular-nums', active ? 'bg-blue-100 text-blue-800 dark:bg-blue-400/20 dark:text-blue-100' : 'bg-slate-100 dark:bg-white/10')

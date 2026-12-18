import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Calculator, ChevronDown, FileCheck2, Landmark, MousePointerClick, UserRound, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Mark } from './LoanChecks'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

/**
 * Shared pieces of the loan and withdrawal cards, on shadcn/ui and its theme tokens, so the cards follow the portal's
 * light or dark theme along with the rest of Ask CORE AI.
 */

/** Where a figure on a card came from, so the participant can see what was looked up and what is theirs to decide */
export type Source = 'request' | 'plan' | 'account' | 'on_file' | 'estimate' | 'choice'

const SOURCE_ICON: Record<Source, LucideIcon> = {
  request: UserRound,
  plan: Landmark,
  account: Wallet,
  on_file: FileCheck2,
  estimate: Calculator,
  choice: MousePointerClick,
}

const AMBER = 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300'
const VIOLET = 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/15 dark:text-violet-200'

export function SourceTag({ source }: { source: Source }) {
  const { t } = useTranslation()
  const Icon = SOURCE_ICON[source]
  if (source === 'estimate')
    return (
      <Badge variant="outline" className={cn(AMBER, 'mt-1 whitespace-nowrap px-2 py-px text-[10.5px]')}>
        <Icon aria-hidden className="h-3 w-3" />
        {t('assist.source.estimate')}
      </Badge>
    )
  return (
    <span className={cn('mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-medium', source === 'choice' ? 'text-accent-foreground' : 'text-muted-foreground')}>
      <Icon aria-hidden className="h-3 w-3" />
      {t(`assist.source.${source}`)}
    </span>
  )
}

export const DemoBadge = ({ className }: { className?: string }) => {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={cn(VIOLET, className)}>
      {t('assist.demo')}
    </Badge>
  )
}

export const EstimateBadge = ({ className }: { className?: string }) => {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={cn(AMBER, className)}>
      <Calculator aria-hidden className="h-3 w-3" />
      {t('assist.source.estimate')}
    </Badge>
  )
}

/** A card in the conversation: shadcn's Card, flat, named by its heading */
export function CardShell({ children, className, labelledBy }: { children: ReactNode; className?: string; labelledBy?: string }) {
  return (
    <Card role="region" aria-labelledby={labelledBy} className={cn('overflow-hidden rounded-2xl', className)}>
      {children}
    </Card>
  )
}

export function CardHeading({ id, children, aside }: { id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h3 id={id} className="text-[15px] font-semibold leading-snug tracking-tight text-card-foreground">
        {children}
      </h3>
      {aside}
    </div>
  )
}

/**
 * The checks the assistant ran, ticked off as each comes back; one that stopped it is marked. Once every check is
 * back it folds to one line ("Looked up for you: 6 checks") that opens to the list, so the card after it stays in view.
 */
export function LookupCard({
  checks,
  done,
  failedAt,
  labelFor,
  valueFor,
}: {
  checks: string[]
  done: number
  failedAt?: string
  labelFor: (c: string) => string
  /** What a check found, shown on the right of its row once it's back */
  valueFor?: (c: string) => string | undefined
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const listId = useId()
  const running = !failedAt && done < checks.length
  const showList = !!failedAt || open
  const list = (
    <ul id={listId} className="space-y-2 border-t border-border px-4 py-3">
      {checks.map((c, i) => {
        const failed = c === failedAt
        const ok = i < done && !failed
        const value = ok ? valueFor?.(c) : undefined
        return (
          <li key={c} className={cn('flex items-center gap-2.5 text-[13px]', ok || failed ? 'text-foreground' : 'text-muted-foreground')}>
            <Mark state={failed ? 'failed' : ok ? 'ok' : 'waiting'} />
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4">
              <span className="truncate">
                {labelFor(c)}
                <span className="sr-only">{failed ? `, ${t('assist.lookup.sr_failed')}` : ok ? `, ${t('assist.lookup.sr_ok')}` : ''}</span>
              </span>
              {value && <span className="min-w-0 truncate text-right font-semibold text-card-foreground">{value}</span>}
            </div>
          </li>
        )
      })}
    </ul>
  )

  // One line, the way the one-click enrollment shows "Getting Your Plan Ready": the check it's on while working, then
  // "Your plan is checked." with the list behind Details. If a check stops, the list opens so the participant sees why.
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div
        className={cn(
          'flex min-h-12 items-center gap-2.5 bg-[linear-gradient(90deg,#F0F8FC_0%,#F2F8FF_55%,#F5F9FF_100%)] px-4 py-2 dark:bg-[linear-gradient(90deg,rgba(56,189,248,0.07)_0%,rgba(96,165,250,0.05)_55%,rgba(96,165,250,0.03)_100%)]',
          showList ? 'rounded-t-2xl' : 'rounded-2xl',
        )}
      >
        <Mark state={failedAt ? 'failed' : running ? 'running' : 'ok'} />
        <p className="min-w-0 flex-1 truncate text-[13.5px] text-card-foreground" role="status">
          {running ? (
            <>
              <span className="la-shimmer font-semibold">{labelFor(checks[done])}</span>
              <span className="ml-1.5 text-[12px] tabular-nums text-muted-foreground">{t('assist.ws.check_count', { n: done + 1, total: checks.length })}</span>
            </>
          ) : failedAt ? (
            <>
              <span className="font-semibold">{t('assist.ws.check_stopped')}</span>
              <span className="ml-1.5 text-[12px] tabular-nums text-muted-foreground">{t('assist.ws.checked_count', { done, count: checks.length })}</span>
            </>
          ) : (
            <span className="font-semibold">{t('assist.ws.check_ready')}</span>
          )}
        </p>
        {!running && !failedAt && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"
          >
            {t('assist.ws.check_details')}
            <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {showList && list}
    </div>
  )
}

/** A short line of plain help under a card's actions */
export function Fine({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[12px] leading-snug text-muted-foreground', className)}>{children}</p>
}

export function Body({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[14px] leading-relaxed text-card-foreground', className)}>{children}</p>
}

/** A status chip on a card: Submitted, Approved, Not Open to You */
export function StatusBadge({ tone, children }: { tone: 'blue' | 'green' | 'slate'; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'rounded-full px-2.5 font-semibold',
        tone === 'blue' && 'border-ring/30 bg-accent text-accent-foreground',
        tone === 'green' && 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300',
        tone === 'slate' && 'border-transparent bg-secondary font-medium text-secondary-foreground',
      )}
    >
      {children}
    </Badge>
  )
}

/** The soft colored glow behind a result's icon, by what happened */
const HERO_GLOW = {
  success:
    'bg-[radial-gradient(40%_70%_at_42%_0%,rgba(134,239,172,0.3)_0%,rgba(134,239,172,0)_70%),radial-gradient(40%_70%_at_60%_0%,rgba(186,230,253,0.28)_0%,rgba(186,230,253,0)_70%)] dark:bg-[radial-gradient(40%_70%_at_42%_0%,rgba(52,211,153,0.12)_0%,rgba(52,211,153,0)_70%),radial-gradient(40%_70%_at_60%_0%,rgba(56,189,248,0.08)_0%,rgba(56,189,248,0)_70%)]',
  pending:
    'bg-[radial-gradient(40%_70%_at_40%_0%,rgba(191,219,254,0.35)_0%,rgba(191,219,254,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(186,230,253,0.3)_0%,rgba(186,230,253,0)_70%)] dark:bg-[radial-gradient(40%_70%_at_40%_0%,rgba(96,165,250,0.12)_0%,rgba(96,165,250,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(56,189,248,0.08)_0%,rgba(56,189,248,0)_70%)]',
  warning:
    'bg-[radial-gradient(40%_70%_at_40%_0%,rgba(254,215,170,0.35)_0%,rgba(254,215,170,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(253,230,138,0.3)_0%,rgba(253,230,138,0)_70%)] dark:bg-[radial-gradient(40%_70%_at_40%_0%,rgba(251,146,60,0.12)_0%,rgba(251,146,60,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(250,204,21,0.08)_0%,rgba(250,204,21,0)_70%)]',
  blocked:
    'bg-[radial-gradient(40%_70%_at_40%_0%,rgba(254,205,211,0.35)_0%,rgba(254,205,211,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(254,226,226,0.3)_0%,rgba(254,226,226,0)_70%)] dark:bg-[radial-gradient(40%_70%_at_40%_0%,rgba(244,63,94,0.12)_0%,rgba(244,63,94,0)_70%),radial-gradient(40%_70%_at_62%_0%,rgba(248,113,113,0.08)_0%,rgba(248,113,113,0)_70%)]',
} as const

const HERO_ICON = {
  success: 'text-emerald-600 dark:text-emerald-400',
  pending: 'text-blue-600 dark:text-blue-300',
  warning: 'text-orange-500 dark:text-orange-400',
  blocked: 'text-rose-500 dark:text-rose-400',
} as const

/**
 * The top of a result card: a soft colored glow, the icon in a white circle, the title and a line under it, centered.
 * The tone says what happened (sent and waiting, done, stopped, not open), never more than that.
 */
export function ResultHero({
  tone,
  Icon,
  id,
  title,
  children,
  aside,
}: {
  tone: keyof typeof HERO_GLOW
  Icon: LucideIcon
  id: string
  title: ReactNode
  children?: ReactNode
  aside?: ReactNode
}) {
  return (
    <div className="relative isolate px-5 pb-4 pt-6 text-center">
      <div aria-hidden className={cn('absolute inset-x-0 top-0 -z-10 h-32 blur-xl', HERO_GLOW[tone])} />
      {aside && <div className="absolute right-4 top-4">{aside}</div>}
      <span aria-hidden className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-black/5 dark:bg-white/10 dark:ring-white/10">
        <Icon className={cn('h-6 w-6', HERO_ICON[tone])} strokeWidth={2} />
      </span>
      <h3 id={id} className="mt-3 text-[16px] font-semibold leading-snug tracking-tight text-card-foreground">
        {title}
      </h3>
      {children && <div className="mx-auto mt-1 max-w-md text-[13px] leading-snug text-muted-foreground">{children}</div>}
    </div>
  )
}

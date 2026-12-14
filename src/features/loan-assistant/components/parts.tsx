import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Calculator, Check, CheckCircle2, ChevronDown, FileCheck2, Landmark, Loader2, MousePointerClick, UserRound, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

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
export function LookupCard({ checks, done, failedAt, labelFor }: { checks: string[]; done: number; failedAt?: string; labelFor: (c: string) => string }) {
  const { t } = useTranslation()
  const running = !failedAt && done < checks.length
  const list = (
    <ul className="space-y-1.5">
      {checks.map((c, i) => {
        const failed = c === failedAt
        const ok = i < done && !failed
        const current = running && i === done
        return (
          <li key={c} className={cn('flex items-center gap-2 text-[13px]', ok || failed || current ? 'text-foreground' : 'text-muted-foreground')}>
            {failed ? (
              <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : ok ? (
              <Check aria-hidden className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : current ? (
              <Loader2 aria-hidden className="h-4 w-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
            ) : (
              <span aria-hidden className="mx-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
            )}
            <span>{labelFor(c)}</span>
            <span className="sr-only">{failed ? t('assist.lookup.sr_failed') : ok ? t('assist.lookup.sr_ok') : current ? t('assist.lookup.sr_running') : ''}</span>
          </li>
        )
      })}
    </ul>
  )

  if (!running && !failedAt)
    return (
      <Collapsible className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-400/20 dark:bg-emerald-500/10">
        <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="flex-1">{t('assist.lookup.done', { count: checks.length })}</span>
          <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsibleContent className="px-3.5 pb-3">{list}</CollapsibleContent>
      </Collapsible>
    )

  return (
    <CardShell className="px-4 py-3.5">
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground" role="status">
        {running ? t('assist.lookup.running') : t('assist.lookup.stopped')}
      </p>
      {list}
    </CardShell>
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

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Ban, ChevronRight, CircleSlash } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { usd } from '@/features/transactions/tx/txData'
import { useAssistant } from '../assistantStore'
import type { InServiceKind } from '../services/planService'
import { Body, CardHeading, CardShell, Fine, StatusBadge } from './parts'
import type { PathLinks } from './LoanCards'

const ageText = (age: number) => (age % 1 === 0.5 ? `${Math.floor(age)}½` : String(age))

/** A secondary action on a card: shadcn's outline button as a white pill */
const PILL = 'h-9 rounded-full px-4 text-[13px]'
/** A text link on a card */
const LINK = 'h-auto p-0 text-[13px] font-semibold'

/** The withdrawal types in the plan, each with what is open to this participant. A closed one can still be picked to see why. */
export function WithdrawalOptionsCard({ onlyAvailable, active }: { onlyAvailable: boolean; active: boolean }) {
  const { t } = useTranslation()
  const w = useAssistant((x) => x.withdrawal)
  const choose = useAssistant((x) => x.chooseWithdrawal)
  const id = useId()
  if (!w.lookup) return null
  const list = w.lookup.choices.filter((c) => !onlyAvailable || c.available)
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>{t(onlyAvailable ? 'assist.w.options_available' : 'assist.w.options_title')}</CardHeading>
      <ul className="mt-3 space-y-2">
        {list.map((c) => {
          const selected = active && w.selected === c.kind
          return (
            <li key={c.kind}>
              <Button
                type="button"
                variant="outline"
                disabled={!active}
                aria-pressed={selected}
                onClick={() => choose(c.kind)}
                className={cn(
                  'h-auto w-full justify-start gap-3 whitespace-normal rounded-xl px-3.5 py-3 text-left font-normal disabled:opacity-70',
                  selected && 'border-ring bg-accent',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-card-foreground">{t(`tx.withdrawal.kind_${c.kind}`)}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{t(`tx.withdrawal.kind_${c.kind}_desc`)}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {c.available ? (
                      <span className="text-[12.5px] font-semibold tabular-nums text-card-foreground">{t('assist.w.up_to', { amount: usd(c.max) })}</span>
                    ) : (
                      <StatusBadge tone="slate">{t('assist.w.not_open')}</StatusBadge>
                    )}
                    {c.available && c.needsReason && <StatusBadge tone="slate">{t('assist.w.needs_reason')}</StatusBadge>}
                  </span>
                </span>
                {active && <ChevronRight aria-hidden className="text-muted-foreground" />}
              </Button>
            </li>
          )
        })}
      </ul>
    </CardShell>
  )
}

/**
 * A type the plan doesn't allow for this participant: what they chose, the plan's reason in plain words, that nothing
 * was submitted, and where to go next. There is deliberately no submit or continue action here.
 */
export function WithdrawalBlockedCard({ kind, active, links }: { kind: InServiceKind; active: boolean; links: PathLinks }) {
  const { t } = useTranslation()
  const lookup = useAssistant((x) => x.withdrawal.lookup)
  const change = useAssistant((x) => x.changeOption)
  const id = useId()
  const c = lookup?.choices.find((x) => x.kind === kind)
  if (!c?.blocked) return null
  const why =
    c.blocked.rule === 'age'
      ? t('assist.w.blocked_age', { opens: ageText(c.blocked.opensAtAge), age: ageText(c.blocked.age) })
      : t('assist.w.blocked_little', { min: usd(c.blocked.min) })
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>
        <span className="flex items-center gap-2">
          <Ban aria-hidden className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          {t('assist.w.blocked_title', { kind: t(`tx.withdrawal.kind_${kind}`) })}
        </span>
      </CardHeading>
      <Body className="mt-1.5">{why}</Body>
      <Fine className="mt-1.5">{t('assist.w.blocked_no_exceptions')}</Fine>
      <p className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-card-foreground">
        <CircleSlash aria-hidden className="h-4 w-4 text-muted-foreground" />
        {t('assist.w.no_request')}
      </p>
      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="button" variant="outline" onClick={change} className={PILL}>
            {t('assist.w.change_option')}
          </Button>
          <Button type="button" variant="link" onClick={links.manual} className={LINK}>
            {t('assist.card.manual')}
          </Button>
          <Button type="button" variant="link" onClick={links.support} className={LINK}>
            {t('assist.contact_support')}
          </Button>
        </div>
      )}
    </CardShell>
  )
}

/** An open type, with a reason if it needed one: the participant continues in the withdrawal form, already filled in */
export function WithdrawalReadyCard({ active, onContinue }: { active: boolean; onContinue: () => void }) {
  const { t } = useTranslation()
  const w = useAssistant((x) => x.withdrawal)
  const change = useAssistant((x) => x.changeOption)
  const id = useId()
  const c = w.lookup?.choices.find((x) => x.kind === w.selected)
  if (!c) return null
  return (
    <CardShell labelledBy={id} className="px-4 py-4">
      <CardHeading id={id}>{t(`tx.withdrawal.kind_${c.kind}`)}</CardHeading>
      {w.reason && <p className="mt-0.5 text-[13px] font-medium text-muted-foreground">{t('assist.w.reason_line', { reason: t(`tx.withdrawal.reason_${w.reason}`) })}</p>}
      <Body className="mt-1.5">{t('assist.w.ready_body', { amount: usd(c.max) })}</Body>
      <Fine className="mt-1.5">{t('assist.w.ready_next')}</Fine>
      {active && (
        <>
          <Button type="button" onClick={onContinue} className="mt-3 h-11 w-full rounded-full text-[14px] font-semibold">
            {t('assist.w.continue')}
          </Button>
          <div className="mt-2 flex flex-wrap justify-center gap-x-4">
            <Button type="button" variant="link" onClick={change} className={LINK}>
              {t('assist.w.change_option')}
            </Button>
          </div>
        </>
      )}
    </CardShell>
  )
}

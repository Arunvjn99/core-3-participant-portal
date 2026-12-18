import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDialogA11y } from '@/lib/useDialogA11y'
import { useLoanChoice } from '../loanChoice'
import { openAssistant } from '../openAssistant'

const MANUAL_ROUTE = { loan: '/transactions/loan', withdrawal: '/transactions/withdrawal' } as const

/**
 * "How Would You Like to Continue?": what "Take a Loan" and "Start a Withdrawal" open. The assistant for that task (its
 * full-screen chat) is the one solid blue choice; continuing on their own, the existing workflow, is a plain text link
 * below it. Closing it (X, Cancel, Escape or the backdrop) creates nothing and puts focus back on the card's button.
 */
export function LoanChoiceDialog() {
  const open = useLoanChoice((x) => x.open)
  if (!open) return null
  return createPortal(<ChoiceDialog />, document.body)
}

function ChoiceDialog() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const hide = useLoanChoice((x) => x.hide)
  const task = useLoanChoice((x) => x.task)
  // The withdrawal's own words, where they differ from the loan's
  const k = (key: string) => (task === 'withdrawal' ? `assist.choice.w_${key}` : `assist.choice.${key}`)
  const ref = useDialogA11y<HTMLDivElement>(true, hide)
  const titleId = useId()
  const descId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const ownDescId = useId()
  const closeBtn = useRef<HTMLButtonElement>(null)

  // Focus moves in at once, to Close rather than to a choice, so Enter alone never starts one. (After the dialog hook's
  // own effect, which remembers "Take a Loan" to return focus to.)
  useEffect(() => {
    closeBtn.current?.focus()
  }, [])

  // The page behind stays still while the window is open
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const withAssistant = () => {
    hide()
    openAssistant(task)
  }
  const onMyOwn = () => {
    hide()
    navigate(MANUAL_ROUTE[task])
  }

  // Arrow keys move between the two choices, as well as Tab
  const onArrow = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    const items = [...(panel.current?.querySelectorAll<HTMLButtonElement>('[data-choice]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    e.preventDefault()
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
    items[(at + step + items.length) % items.length]?.focus()
  }

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-app-blocking-overlay
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4 dark:bg-black/70"
      onClick={(e) => e.target === e.currentTarget && hide()}
    >
      <div ref={panel} onKeyDown={onArrow} className="w-full max-w-xl rounded-[24px] bg-card p-5 text-card-foreground ring-1 ring-border sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[19px] font-bold leading-snug tracking-tight">
              {t('assist.choice.title')}
            </h2>
            <p id={descId} className="mt-1 text-[13.5px] leading-snug text-muted-foreground">
              {t(k('sub'))}
            </p>
          </div>
          <Button ref={closeBtn} type="button" variant="ghost" onClick={hide} aria-label={t('assist.choice.close')} className="-mr-1.5 -mt-1 h-9 w-9 shrink-0 rounded-full p-0">
            <X aria-hidden className="!size-5" />
          </Button>
        </div>

        {/* Primary: the Loan Assistant */}
        <button
          type="button"
          data-choice
          onClick={withAssistant}
          className="group mt-5 flex w-full items-center gap-3 rounded-2xl bg-primary p-4 text-left text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card motion-reduce:transition-none dark:bg-blue-600 dark:hover:bg-blue-700"
        >
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-snug">{t(k('assistant'))}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-primary-foreground">{t(k('assistant_desc'))}</span>
          </span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </button>

        {/* Tertiary: the existing workflow on their own, then Cancel */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              data-choice
              onClick={onMyOwn}
              aria-describedby={ownDescId}
              className="-mx-1 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[14px] font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('assist.choice.own')}
              <ChevronRight aria-hidden className="h-4 w-4" />
            </button>
            <p id={ownDescId} className="text-[12.5px] leading-snug text-muted-foreground">
              {t('assist.choice.own_desc')}
            </p>
          </div>
          <Button type="button" variant="ghost" onClick={hide} className="h-10 shrink-0 rounded-full px-5 text-[14px]">
            {t('assist.choice.cancel')}
          </Button>
        </div>
      </div>
    </div>
  )
}

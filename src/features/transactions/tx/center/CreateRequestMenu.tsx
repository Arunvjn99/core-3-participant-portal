import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowLeftRight, Banknote, ChevronDown, HandCoins, Plus, Scale, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { HEADING, MUTED_TEXT, PILL_PRIMARY } from '@/features/enrollment/enrollmentUi'

const ITEM = '[role="menuitem"]'

/**
 * The Transaction Center's one primary button. It opens a short menu of every request the participant can start,
 * grouped the way the page is (take money out, manage investments, bring money in), and goes straight to that flow.
 * Keyboard: Down arrow or Enter opens it on the first item; arrows, Home and End move; Escape closes and returns
 * focus to the button; Tab or a click outside closes it.
 */
export function CreateRequestMenu() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const groups: { title: string; items: { Icon: LucideIcon; label: string; to: string }[] }[] = [
    {
      title: t('tx.center.out_title'),
      items: [
        { Icon: HandCoins, label: t('tx.center.loan_title'), to: '/transactions/loan' },
        { Icon: Banknote, label: t('tx.center.withdraw_title'), to: '/transactions/withdrawal' },
      ],
    },
    {
      title: t('tx.center.invest_title'),
      items: [
        { Icon: ArrowLeftRight, label: t('tx.center.transfer_title'), to: '/transactions/transfer' },
        { Icon: Scale, label: t('tx.center.rebalance_title'), to: '/transactions/rebalance' },
      ],
    },
    { title: t('tx.center.in_title'), items: [{ Icon: ArrowDownToLine, label: t('tx.center.rollover_title'), to: '/transactions/rollover' }] },
  ]

  useEffect(() => {
    if (!open) return
    wrap.current?.querySelector<HTMLElement>(ITEM)?.focus()
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const onMenuKey = (e: KeyboardEvent) => {
    const list = Array.from(wrap.current?.querySelectorAll<HTMLElement>(ITEM) ?? [])
    const i = list.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => {
      e.preventDefault()
      list[(n + list.length) % list.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(list.length - 1)
    else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div ref={wrap} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={cn(PILL_PRIMARY, 'w-full gap-1.5 pl-4 pr-3.5 sm:w-auto')}
      >
        <Plus aria-hidden className="h-4 w-4" />
        {t('tx.center.create_request')}
        <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t('tx.center.create_request')}
          onKeyDown={onMenuKey}
          className="absolute left-0 right-0 top-full z-50 mt-2 rounded-2xl bg-surface-elevated p-1.5 shadow-[0_16px_36px_-20px_rgba(11,21,51,0.35)] ring-1 ring-slate-200/80 sm:left-auto sm:w-72 dark:ring-white/10"
        >
          {groups.map((g, gi) => (
            <div key={g.title} role="group" aria-label={g.title} className={cn(gi > 0 && 'mt-1 border-t border-slate-200/80 pt-1 dark:border-white/10')}>
              <p aria-hidden className={cn('px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide', MUTED_TEXT)}>
                {g.title}
              </p>
              {g.items.map(({ Icon, label, to }) => (
                <button
                  key={to}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => {
                    setOpen(false)
                    navigate(to)
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-900/[0.04] focus:bg-blue-50 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10"
                >
                  <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCE7FD] text-[#1D4ED8] dark:bg-[#1B2A55] dark:text-[#93B4FF]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={cn('text-[14px] font-semibold', HEADING)}>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

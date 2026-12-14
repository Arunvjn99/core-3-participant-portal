import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { Info, Minus, Plus, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { clamp, limitTyping, round2 } from './model'

/**
 * Building blocks for the Core enrollment agent. One type scale (12 / 13 / 14 / 15 / 16 / 28px), one radius scale
 * (8 / 12 / 16 / 20px), slate ink and a single blue accent, so every surface reads as the same product.
 */

/** The agent's mark. While it works, the gradient turns slowly. With `face`, it has two eyes that blink now and then. */
export function AgentMark({ size = 28, working = false, face = false, star = false }: { size?: number; working?: boolean; face?: boolean; star?: boolean }) {
  const reduce = useReducedMotion()
  const eye = { width: Math.max(2, size * 0.09), height: size * 0.2 }
  if (star) return <CoreAIStarMark size={size} working={working} />
  return (
    <span className="relative inline-flex shrink-0 overflow-hidden rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.12),0_0_0_1px_rgba(255,255,255,0.9)]" style={{ width: size, height: size }} aria-hidden>
      <motion.span
        className="absolute inset-[-25%] bg-[conic-gradient(from_0deg,#1d4ed8,#3b82f6,#818cf8,#38bdf8,#1d4ed8)]"
        animate={working && !reduce ? { rotate: 360 } : { rotate: 0 }}
        transition={working && !reduce ? { duration: 2.4, ease: 'linear', repeat: Infinity } : { duration: 0.6 }}
      />
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.55),transparent_55%)]" />
      {face ? (
        <motion.span
          className="relative m-auto flex items-center"
          style={{ gap: size * 0.14 }}
          animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1, 1] }}
          transition={{ duration: 4.2, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
        >
          <span className="rounded-full bg-white" style={eye} />
          <span className="rounded-full bg-white" style={eye} />
        </motion.span>
      ) : (
        <svg viewBox="0 0 24 24" className="relative m-auto" style={{ width: size * 0.5, height: size * 0.5 }}>
          <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9L12 3.5z" fill="white" />
        </svg>
      )}
    </span>
  )
}

/** Core AI's two-point star (the one on the Ask CORE AI button), drawn sharp at any size on a white disc. */
function CoreAIStarMark({ size, working }: { size: number; working: boolean }) {
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full bg-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.45),0_0_0_1px_rgba(148,163,184,0.25)] dark:bg-slate-900 dark:shadow-[0_6px_18px_-6px_rgba(56,189,248,0.4),0_0_0_1px_rgba(255,255,255,0.12)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <motion.svg
        viewBox="0 0 24 24"
        style={{ width: size * 0.62, height: size * 0.62 }}
        animate={working && !reduce ? { rotate: [0, 12, -6, 0], scale: [1, 1.08, 0.96, 1] } : { rotate: 0, scale: 1 }}
        transition={working && !reduce ? { duration: 2.2, ease: 'easeInOut', repeat: Infinity } : { duration: 0.4 }}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <path d="M10 4.5Q11.44 12.06 19 13.5Q11.44 14.94 10 22.5Q8.56 14.94 1 13.5Q8.56 12.06 10 4.5Z" fill={`url(#${gid})`} />
        <path d="M19 1Q19.64 4.36 23 5Q19.64 5.64 19 9Q18.36 5.64 15 5Q18.36 4.36 19 1Z" fill={`url(#${gid})`} />
      </motion.svg>
    </span>
  )
}

/** A three-quarter ring that fills to `fraction`, with whatever sits in its middle. */
export function RingGauge({ fraction, size = 128, delay = 0, children }: { fraction: number; size?: number; delay?: number; children?: React.ReactNode }) {
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  const filled = 75 * clamp(fraction, 0, 1)
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full rotate-[135deg]" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" x2="1" y1="1" y2="0">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="42" fill="none" pathLength={100} strokeDasharray="75 100" strokeWidth={9} strokeLinecap="round" className="stroke-slate-100 dark:stroke-gray-800" />
        <motion.circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          pathLength={100}
          stroke={`url(#${gid})`}
          strokeWidth={9}
          strokeLinecap="round"
          initial={reduce ? false : { strokeDasharray: '0 100' }}
          animate={{ strokeDasharray: `${filled} 100` }}
          transition={{ delay, duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="relative flex flex-col items-center leading-none">{children}</span>
    </span>
  )
}

/** Text with a soft moving highlight, for whatever the agent is doing right now. */
export function Shimmer({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <span className={className}>{children}</span>
  return (
    <motion.span
      className={cn('bg-clip-text text-transparent', className)}
      style={{ backgroundImage: 'linear-gradient(90deg,#64748b 0%,#64748b 35%,#0f172a 50%,#64748b 65%,#64748b 100%)', backgroundSize: '250% 100%', WebkitBackgroundClip: 'text' }}
      animate={{ backgroundPosition: ['100% 0%', '-150% 0%'] }}
      transition={{ duration: 1.8, ease: 'linear', repeat: Infinity }}
    >
      {children}
    </motion.span>
  )
}

/** A number that glides to its new value when it changes. With `countUp` it starts from zero the first time it's shown. */
export function AnimatedNumber({ value, format, countUp = false, delay = 0 }: { value: number; format: (v: number) => string; countUp?: boolean; delay?: number }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(countUp && !reduce ? 0 : value)
  const from = useRef(countUp && !reduce ? 0 : value)
  const first = useRef(true)
  useEffect(() => {
    if (reduce) {
      from.current = value
      const id = requestAnimationFrame(() => setShown(value))
      return () => cancelAnimationFrame(id)
    }
    const isFirst = first.current
    first.current = false
    const controls = animate(from.current, value, {
      duration: isFirst && countUp ? 1.1 : 0.6,
      delay: isFirst ? delay : 0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        from.current = v
        setShown(v)
      },
    })
    return () => controls.stop()
  }, [value, reduce, countUp, delay])
  return <span className="tabular-nums">{format(shown)}</span>
}

/** Agent text that arrives word by word the first time it's shown. */
export function StreamText({ text, stream = true, className }: { text: string; stream?: boolean; className?: string }) {
  const reduce = useReducedMotion()
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
  let i = 0
  return (
    <p className={className}>
      {parts.map((part, pi) => {
        const bold = part.startsWith('**')
        const words = (bold ? part.slice(2, -2) : part).split(/(\s+)/)
        return (
          <span key={pi} className={bold ? 'font-semibold text-slate-900 dark:text-white' : undefined}>
            {words.map((w, wi) => {
              if (/^\s+$/.test(w) || !w) return w
              const d = i++ * 0.022
              return stream && !reduce ? (
                <motion.span key={wi} initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: d, duration: 0.28 }}>
                  {w}
                </motion.span>
              ) : (
                <span key={wi}>{w}</span>
              )
            })}
          </span>
        )
      })}
    </p>
  )
}

export function StatusPill({ tone, children }: { tone: 'blue' | 'amber' | 'green' | 'red'; children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const dot = { blue: 'bg-blue-600', amber: 'bg-amber-500', green: 'bg-emerald-500', red: 'bg-red-500' }[tone]
  const ring = {
    blue: 'bg-blue-50 text-blue-800 ring-blue-200/70 dark:bg-blue-950/40 dark:text-blue-200 dark:ring-blue-900',
    amber: 'bg-amber-50 text-amber-900 ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900',
    green: 'bg-emerald-50 text-emerald-800 ring-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900',
    red: 'bg-red-50 text-red-800 ring-red-200/70 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900',
  }[tone]
  return (
    <span className={cn('inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-[12px] font-medium ring-1', ring)}>
      <span className="relative flex h-1.5 w-1.5">
        {tone === 'blue' && !reduce && <span className={cn('absolute inset-0 animate-ping rounded-full opacity-60', dot)} />}
        <span className={cn('relative h-1.5 w-1.5 rounded-full', dot)} />
      </span>
      {children}
    </span>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50',
        checked ? 'justify-end bg-blue-600' : 'justify-start bg-slate-300 dark:bg-gray-600',
      )}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 34 }} className="h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)]" />
    </button>
  )
}

/** A segmented control with a sliding selection. */
export function Segmented<T extends string | number>({ value, options, onChange, label, size = 'md' }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; size?: 'sm' | 'md' }) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex w-full gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex-1 rounded-lg px-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              size === 'sm' ? 'h-8 text-[13px]' : 'h-9 text-[14px]',
              active ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-gray-400',
            )}
          >
            {active && <motion.span layoutId={`seg-${id}`} transition={{ type: 'spring', stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08),0_0_0_1px_rgba(15,23,42,0.04)] dark:bg-gray-900" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Small selectable pills for quick values. */
export function Pills<T extends string | number>({ value, options, onChange, label }: { value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <motion.button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            whileTap={{ scale: 0.96 }}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-8 rounded-lg border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              active ? 'border-blue-600 bg-blue-600 text-white shadow-[0_1px_2px_rgba(37,99,235,0.3)]' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200',
            )}
          >
            {o.label}
          </motion.button>
        )
      })}
    </div>
  )
}

export function Stepper({ value, onChange, min, max, step = 1, label, prefix, suffix, onInvalid, describedBy }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string; prefix?: string; suffix?: string; /** Report a typed value outside min–max instead of snapping it into range */ onInvalid?: (bad: boolean) => void; describedBy?: string }) {
  const { t } = useTranslation()
  /** What's typed, kept while it's outside the range so it can be corrected */
  const [draft, setDraft] = useState<string | null>(null)
  const bad = draft !== null && (() => {
    const n = parseFloat(draft)
    return Number.isFinite(n) && (n < min || n > max)
  })()
  const stepTo = (v: number) => {
    setDraft(null)
    onInvalid?.(false)
    onChange(clamp(round2(v), min, max))
  }
  const btn = 'flex h-9 w-9 items-center justify-center text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent dark:hover:bg-gray-800 dark:hover:text-white'
  return (
    <div className={cn('inline-flex h-9 items-center overflow-hidden rounded-lg border bg-white focus-within:ring-2 dark:bg-gray-900', bad ? 'border-red-500 ring-2 ring-red-100 focus-within:border-red-500 focus-within:ring-red-100 dark:ring-red-900/40' : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100 dark:border-gray-700 dark:focus-within:ring-blue-900/40')} role="group" aria-label={label}>
      <button type="button" className={btn} disabled={value <= min} onClick={() => stepTo(value - step)} aria-label={`${t('enrollment.quick.decrease')}: ${label}`}>
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span className="flex h-full items-center border-x border-slate-200 px-1 dark:border-gray-700">
        {prefix && <span className="pl-1.5 text-[14px] text-slate-400">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={onInvalid ? (draft ?? value) : value}
          aria-label={label}
          aria-invalid={bad || undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            const n = parseFloat(e.target.value)
            if (!onInvalid) {
              if (Number.isFinite(n)) onChange(clamp(n, min, max))
              return
            }
            const typed = limitTyping(e.target.value, max, 2)
            setDraft(typed)
            const n2 = parseFloat(typed)
            const out = Number.isFinite(n2) && (n2 < min || n2 > max)
            onInvalid(out)
            if (Number.isFinite(n2) && !out) onChange(n2)
          }}
          onBlur={() => {
            // A valid entry settles into the value; an out-of-range one stays so the error stays in view
            if (onInvalid && !bad) setDraft(null)
          }}
          className="h-full w-12 bg-transparent text-center text-[14px] font-semibold tabular-nums text-slate-900 [appearance:textfield] focus:outline-none dark:text-white [&::-webkit-inner-spin-button]:appearance-none"
        />
        {suffix && <span className="pr-1.5 text-[14px] text-slate-400">{suffix}</span>}
      </span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => stepTo(value + step)} aria-label={`${t('enrollment.quick.increase')}: ${label}`}>
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  )
}

/** A short explanation on hover, focus or tap. */
/** Only one tooltip shows at a time: opening one closes the rest */
const TIP_OPEN_EVENT = 'core-infotip-open'
const TIP_GAP = 8
const TIP_EDGE = 12

/**
 * An info icon whose tooltip opens on hover, focus or tap. The tooltip is drawn above everything (so a panel's edge
 * never cuts it off), kept inside the window, and flips below the icon when there's no room above.
 */
export function InfoTip({ label, text, side = 'top', wide = false, align = 'center' }: { label: string; text: React.ReactNode; side?: 'top' | 'bottom'; /** Room for a small table */ wide?: boolean; /** 'end' lines the tooltip's right edge up with the icon, for icons near a card's right edge */ align?: 'center' | 'end' }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLSpanElement>(null)

  const show = () => {
    window.dispatchEvent(new CustomEvent(TIP_OPEN_EVENT, { detail: id }))
    setOpen(true)
  }

  useEffect(() => {
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) setOpen(false)
    }
    window.addEventListener(TIP_OPEN_EVENT, onOther)
    return () => window.removeEventListener(TIP_OPEN_EVENT, onOther)
  }, [id])

  // Place it next to the icon, clamped to the window; close it if the page scrolls or resizes underneath
  useLayoutEffect(() => {
    if (!open || !btn.current || !tip.current) return
    const b = btn.current.getBoundingClientRect()
    const el = tip.current
    const w = Math.min(wide ? 300 : 256, window.innerWidth - TIP_EDGE * 2)
    el.style.width = `${w}px`
    const h = el.offsetHeight
    const want = align === 'end' ? b.right + 8 - w : b.left + b.width / 2 - w / 2
    const left = Math.min(Math.max(want, TIP_EDGE), window.innerWidth - w - TIP_EDGE)
    const above = b.top - TIP_GAP - h
    const below = b.bottom + TIP_GAP
    const fitsAbove = above >= TIP_EDGE
    const fitsBelow = below + h <= window.innerHeight - TIP_EDGE
    const top = side === 'top' ? (fitsAbove || !fitsBelow ? above : below) : fitsBelow || !fitsAbove ? below : above
    el.style.left = `${left}px`
    el.style.top = `${Math.max(top, TIP_EDGE)}px`
    el.style.visibility = 'visible'
    const close = () => setOpen(false)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, side, wide, align])

  return (
    <span className="relative inline-flex align-middle" onMouseEnter={show} onMouseLeave={() => setOpen(false)}>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={show}
        onFocus={show}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:text-gray-200"
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>
      {open &&
        createPortal(
          <span
            ref={tip}
            id={id}
            role="tooltip"
            style={{ visibility: 'hidden' }}
            className="pointer-events-none fixed left-0 top-0 z-[200] block rounded-lg bg-slate-900 px-3 py-2 text-left text-[12px] font-normal leading-[1.5] text-white shadow-xl dark:bg-gray-800"
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  )
}

/** A side panel on wide screens and a bottom sheet on phones, for focused edits. */
/**
 * A slide-out panel: from small screens up it slides in from the right and runs the full height of the window,
 * flush with its edge; on phones it rises from the bottom. The page behind gets only a light tint, never a blur, so
 * the plan stays readable while it updates live.
 */
export function Sheet({ open, onClose, title, subtitle, children, footer, wide = false, stacked = false }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; /** true: a wide document panel; 'md': room for two columns */ wide?: boolean | 'md'; stacked?: boolean }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  /** Phones get a bottom sheet; anything wider a panel from the right */
  const fromRight = typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches
  const offscreen = fromRight ? { x: '100%' } : { y: '100%' }
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusFirst = window.setTimeout(() => panel.current?.querySelector<HTMLElement>('button, [href], input, select, textarea')?.focus(), 60)
    const onKey = (e: KeyboardEvent) => {
      // Only the panel that holds focus responds, so a stacked panel closes on its own
      if (!panel.current?.contains(document.activeElement)) return
      if (e.key === 'Escape') closeRef.current()
      if (e.key !== 'Tab') return
      const items = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea')]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(focusFirst)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus()
    }
  }, [open])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className={cn('fixed inset-0 flex items-end justify-end sm:items-stretch', stacked ? 'z-[80]' : 'z-[70]')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <button type="button" aria-label={t('enrollment.core.close')} onClick={onClose} className="absolute inset-0 cursor-default bg-slate-900/10 dark:bg-black/30" />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={reduce ? { opacity: 0 } : offscreen}
            animate={reduce ? { opacity: 1 } : { x: 0, y: 0 }}
            exit={reduce ? { opacity: 0 } : offscreen}
            transition={{ type: 'tween', duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative flex w-full flex-col rounded-t-[20px] bg-white shadow-[-12px_0_40px_-12px_rgba(15,23,42,0.25)] sm:h-full sm:max-h-none sm:rounded-none sm:border-l sm:border-slate-200 dark:bg-gray-900 dark:sm:border-gray-800',
              wide === 'md' ? 'max-h-[88vh] sm:w-[min(780px,100vw)]' : wide ? 'max-h-[94vh] sm:w-[min(980px,100vw)]' : 'max-h-[88vh] sm:w-[440px]',
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4 pt-5 dark:border-gray-800">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">{title}</h2>
                {subtitle && <p className="mt-0.5 text-[13px] text-slate-500 dark:text-gray-400">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label={t('enrollment.core.close')} className="-mr-2 -mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-gray-800">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4 dark:border-gray-800">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** A soft area chart that draws itself in. */
export function Sparkline({ points, height = 64, delay = 0, endDot = true, yMax }: { points: number[]; height?: number; delay?: number; endDot?: boolean; /** Top of the scale; when set, $0 is the bottom edge and `yMax` the top edge */ yMax?: number }) {
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  if (points.length < 2) return null
  const w = 600
  const max = Math.max(...points) || 1
  const yOf = (v: number) => (yMax ? height * (1 - v / yMax) : height - 4 - (v / max) * (height - 10))
  const xy = points.map((v, i) => [(i / (points.length - 1)) * w, yOf(v)] as const)
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${w} ${height} L0 ${height} Z`
  const [ex, ey] = xy[xy.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="block h-16 w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={area} fill={`url(#${gid})`} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.5, duration: 0.6 }} />
      <motion.path d={line} fill="none" stroke="#2563eb" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay, duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
      {endDot && <motion.circle cx={ex} cy={ey} r={4} fill="#2563eb" stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: delay + 1.1, type: 'spring', stiffness: 400, damping: 18 }} />}
    </svg>
  )
}

/**
 * Projection chart you can explore: hover, drag or use the arrow keys to read the balance at any age.
 * Points are one per year, starting at `startAge`.
 */
export function ProjectionChart({ points, startAge, height = 72, delay = 0, format, label, pointLabel, yMax }: {
  points: number[]
  startAge: number
  height?: number
  /** Top of the scale, so the chart lines up with axis ticks drawn around it */
  yMax?: number
  delay?: number
  format: (v: number) => string
  label: string
  pointLabel: (age: number, value: string) => string
}) {
  const reduce = useReducedMotion()
  const [active, setActive] = useState<number | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  if (points.length < 2) return null
  const last = points.length - 1
  const max = Math.max(...points) || 1
  const xPct = (i: number) => (i / last) * 100
  // Vertical position as a percentage of the chart's height, so it lines up however tall the chart is drawn
  const yPct = (v: number) => (yMax ? (1 - v / yMax) * 100 : ((height - 4 - (v / max) * (height - 10)) / height) * 100)
  const pick = (clientX: number) => {
    const box = boxRef.current?.getBoundingClientRect()
    if (!box || box.width === 0) return
    setActive(clamp(Math.round(((clientX - box.left) / box.width) * last), 0, last))
  }
  const onKey = (e: React.KeyboardEvent) => {
    const cur = active ?? last
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next === null) return
    e.preventDefault()
    setActive(clamp(next, 0, last))
  }
  const i = active
  const text = i === null ? '' : pointLabel(startAge + i, format(points[i]))
  return (
    <div
      ref={boxRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={startAge}
      aria-valuemax={startAge + last}
      aria-valuenow={startAge + (i ?? last)}
      aria-valuetext={pointLabel(startAge + (i ?? last), format(points[i ?? last]))}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
      className="relative h-full w-full cursor-crosshair touch-none rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
    >
      <Sparkline points={points} height={height} delay={delay} endDot={false} yMax={yMax} />
      {/* Round markers drawn in HTML: the stretched SVG would squash them */}
      <motion.span
        className="pointer-events-none absolute h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-600 dark:border-gray-900"
        style={{ left: '100%', top: `${yPct(points[last])}%`, x: '-50%', y: '-50%' }}
        initial={reduce ? false : { scale: 0 }}
        animate={{ scale: i === null ? 1 : 0 }}
        transition={{ delay: i === null ? delay + 1.1 : 0, type: 'spring', stiffness: 400, damping: 18 }}
        aria-hidden
      />
      {i !== null && (
        <>
          <span className="pointer-events-none absolute inset-y-0 w-px bg-blue-600/40" style={{ left: `${xPct(i)}%` }} aria-hidden />
          <span
            className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 shadow dark:border-gray-900"
            style={{ left: `${xPct(i)}%`, top: `${yPct(points[i])}%` }}
            aria-hidden
          />
          <span
            className="pointer-events-none absolute whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[12px] font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900"
            style={{ left: `${xPct(i)}%`, top: yPct(points[i]) < 50 ? `calc(${yPct(points[i])}% + 10px)` : `calc(${yPct(points[i])}% - 34px)`, transform: `translateX(${i / last > 0.75 ? '-100%' : i / last < 0.25 ? '0' : '-50%'})` }}
            aria-hidden
          >
            {text}
          </span>
        </>
      )}
    </div>
  )
}

/** A tick that draws itself, for completed work. */
export function DrawnCheck({ className, delay = 0 }: { className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <motion.path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay, duration: 0.4, ease: 'easeOut' }} />
    </svg>
  )
}

/** A soft, even glow around the edges of the screen that breathes while the agent is working. */
export function EdgeGlow({ active }: { active: boolean }) {
  const reduce = useReducedMotion()
  return createPortal(
    <AnimatePresence>
      {active && (
        <motion.div key="glow" className="pointer-events-none fixed inset-0 z-[65]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} aria-hidden>
          <motion.div
            className="absolute inset-0"
            style={{ boxShadow: 'inset 0 0 0 2px rgba(37,99,235,0.55), inset 0 0 18px 2px rgba(37,99,235,0.28), inset 0 0 60px 8px rgba(59,130,246,0.12)' }}
            animate={reduce ? undefined : { opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Core AI as a character: a glossy orb with gently curved eyes that floats, glows and beams now and then. */
export function Mascot({ size = 132 }: { size?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.span className="relative inline-flex" style={{ width: size, height: size }} animate={reduce ? undefined : { y: [0, -7, 0] }} transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }} aria-hidden>
      <span className="absolute -inset-8 rounded-full bg-blue-400/20 blur-3xl" />
      <span className="absolute left-1/2 top-[108%] h-4 w-3/5 -translate-x-1/2 rounded-full bg-blue-600/20 blur-md" />
      <span
        className="relative h-full w-full rounded-full"
        style={{
          background:
            'radial-gradient(circle at 26% 34%, rgba(103,232,249,0.95) 0%, rgba(103,232,249,0) 36%), radial-gradient(circle at 70% 24%, rgba(224,231,255,0.9) 0%, rgba(224,231,255,0) 30%), radial-gradient(circle at 55% 88%, #2563eb 0%, rgba(37,99,235,0) 58%), linear-gradient(160deg, #7dd3fc 0%, #60a5fa 36%, #3b82f6 74%, #2563eb 100%)',
          boxShadow: 'inset -10px -14px 28px rgba(37,99,235,0.35), inset 8px 10px 20px rgba(255,255,255,0.4), 0 20px 44px rgba(37,99,235,0.28)',
        }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
          {/* Gently curved eyes that beam a little now and then */}
          <motion.g style={{ transformOrigin: '50% 45%' }} animate={reduce ? undefined : { scaleY: [1, 1, 0.55, 1, 1] }} transition={{ duration: 4.6, times: [0, 0.88, 0.92, 0.96, 1], repeat: Infinity }}>
            <path d="M30 49 Q36 42 42 49" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" />
            <path d="M58 49 Q64 42 70 49" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" />
          </motion.g>
        </svg>
      </span>
    </motion.span>
  )
}

const FIELD = ['#93c5fd', '#2563eb', '#1e3a8a', '#fbbf24', '#60a5fa']

/** Confetti that drifts down across the whole page and settles, each piece then floating gently. */
export function ConfettiField({ pieces = 18 }: { pieces?: number }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => {
        const shape = i % 3
        return (
          <motion.span
            key={i}
            className="absolute block"
            style={{ left: `${(i * 53 + 7) % 96}%`, top: `${(i * 37 + 9) % 90}%` }}
            initial={{ y: -240, opacity: 0, rotate: -90 }}
            animate={{ y: 0, opacity: 1, rotate: (i % 2 ? 1 : -1) * (15 + ((i * 23) % 50)) }}
            transition={{ duration: 1.5 + (i % 5) * 0.2, delay: 0.15 + (i % 7) * 0.09, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.span
              className={cn('block', shape === 2 ? 'rounded-full' : 'rounded-[3px]')}
              style={{ width: shape === 0 ? 7 : shape === 1 ? 14 : 9, height: shape === 0 ? 15 : shape === 1 ? 6 : 9, background: FIELD[i % FIELD.length] }}
              animate={{ y: [0, -6, 0], rotate: [0, 12, 0] }}
              transition={{ duration: 3 + (i % 4) * 0.5, delay: 2 + (i % 5) * 0.3, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.span>
        )
      })}
    </div>
  )
}

const CONFETTI = ['#2563eb', '#38bdf8', '#818cf8', '#10b981', '#f59e0b', '#ec4899']

/** A short burst of confetti from a point, once. */
export function Confetti({ pieces = 28 }: { pieces?: number }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2 + (i % 3) * 0.2
        const dist = 70 + ((i * 37) % 60)
        const x = Math.cos(angle) * dist
        const y = Math.sin(angle) * dist * 0.75 - 20
        return (
          <motion.span
            key={i}
            className="absolute block rounded-[2px]"
            style={{ width: i % 2 ? 6 : 4, height: i % 2 ? 10 : 6, background: CONFETTI[i % CONFETTI.length], left: -3, top: -5 }}
            initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0.4 }}
            animate={{ x, y: [0, y, y + 60], opacity: [0, 1, 0], rotate: (i % 2 ? 1 : -1) * (180 + i * 12), scale: 1 }}
            transition={{ duration: 1.4, delay: 0.25 + (i % 6) * 0.02, ease: [0.22, 1, 0.36, 1], times: [0, 0.45, 1] }}
          />
        )
      })}
    </span>
  )
}

import './orb.css'
import { forwardRef, useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { LOAN_CHECKS, type LoanState } from '../assistantStore'
import { needsOf, stateOf, type OrbMood } from '../orbState'
import { Mark } from './LoanChecks'

const SIZE = { sm: 'mt-0.5 h-7 w-7', md: 'h-9 w-9', lg: 'h-28 w-28' } as const

/** Which assistant the blob is: each has its own shape and colors */
export type Agent = 'loan' | 'withdrawal'

/** The loan blob: a puffy cloud, sky blue into lavender into a pink blush */
const CLOUD = [
  [33, 44, 19],
  [53, 33, 22],
  [72, 45, 19],
  [70, 66, 18],
  [50, 70, 20],
  [30, 64, 18],
  [51, 53, 27],
] as const

/** The withdrawal blob: a sideways jelly bean with a soft dip in its back, mint into aqua into sky blue */
const BEAN = 'M13 60 C 11 40 27 27 43 30 C 51 32 55 37 63 33 C 78 26 93 39 89 60 C 86 78 69 86 50 86 C 29 86 14 78 13 60 Z'

const COLORS: Record<Agent, [string, string, string]> = {
  loan: ['#a9d4ff', '#b7b2ff', '#f7a8d6'],
  withdrawal: ['#d8fcec', '#86e3cf', '#8fc6ff'],
}

/**
 * An assistant's character: a soft blob with a glow and two big eyes. The Loan Assistant is a cloud, the Withdrawal
 * Assistant a jelly bean that tilts and wobbles. Its motion follows `mood` (see orbState.ts); it is drawn with SVG and CSS only, and holds still
 * when reduced motion is on.
 */
export function Orb({ mood = 'idle', size = 'sm', agent = 'loan', className }: { mood?: OrbMood; size?: keyof typeof SIZE; agent?: Agent; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [top, middle, bottom] = COLORS[agent]
  const bean = agent === 'withdrawal'
  return (
    <span aria-hidden data-mood={mood} data-size={size} data-agent={agent} className={cn('la-orb relative inline-flex shrink-0', SIZE[size], className)}>
      <span className="la-orb-halo" />
      <svg viewBox="0 0 100 100" className="relative h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="30" y1="10" x2="62" y2="92">
            <stop offset="0%" stopColor={top} />
            <stop offset="52%" stopColor={middle} />
            <stop offset="100%" stopColor={bottom} />
          </linearGradient>
          <radialGradient id={`${id}s`} cx="38%" cy="28%" r="40%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          {/* The blob's outline, so its sheen stays inside it */}
          <clipPath id={`${id}c`}>
            {agent === 'loan' ? CLOUD.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />) : <path d={BEAN} />}
          </clipPath>
        </defs>
        <circle className="la-orb-ring" cx="50" cy="50" r="49" fill="none" strokeWidth="2.5" />
        <g className="la-orb-body">
          {agent === 'loan' ? (
            <g fill={`url(#${id}b)`}>
              {CLOUD.map(([cx, cy, r]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
              ))}
            </g>
          ) : (
            <>
              <path d={BEAN} fill={`url(#${id}b)`} />
              {/* Rosy cheeks */}
              <ellipse cx="25" cy="67" rx="6.5" ry="3.8" fill="#ff8fb8" opacity="0.5" />
              <ellipse cx="75" cy="67" rx="6.5" ry="3.8" fill="#ff8fb8" opacity="0.5" />
            </>
          )}
          {/* A soft sheen on the upper left */}
          <ellipse cx="40" cy={bean ? 42 : 30} rx="22" ry="14" fill={`url(#${id}s)`} clipPath={`url(#${id}c)`} />
          {/* The eyes sit lower on the bean; the blink's own transform stays on the inner group */}
          <g transform={bean ? 'translate(0 8)' : undefined}>
            <g className="la-orb-eyes">
              <ellipse cx="39" cy="48" rx="8" ry="9.5" fill="#ffffff" />
              <ellipse cx="61" cy="48" rx="8" ry="9.5" fill="#ffffff" />
              <g className="la-orb-pupils">
                <ellipse cx="40" cy="49.5" rx="4.6" ry="5.6" fill="#141433" />
                <ellipse cx="62" cy="49.5" rx="4.6" ry="5.6" fill="#141433" />
                <circle cx="41.6" cy="47.2" r="1.5" fill="#ffffff" />
                <circle cx="63.6" cy="47.2" r="1.5" fill="#ffffff" />
              </g>
            </g>
          </g>
        </g>
        <g className="la-orb-sat">
          <circle cx="50" cy="2" r="5" strokeWidth="2" stroke="#ffffff" />
        </g>
      </svg>
    </span>
  )
}

/**
 * The orb as a button: tapping it opens the "Loan Assistant status" panel. It never starts or sends anything. Its
 * name carries the status in words, so the motion is never the only cue.
 */
export const OrbButton = forwardRef<
  HTMLButtonElement,
  { mood: OrbMood; size: 'md' | 'lg'; status: string; open: boolean; panelId: string; onToggle: () => void; agent?: Agent; className?: string }
>(function OrbButton({ mood, size, status, open, panelId, onToggle, agent = 'loan', className }, ref) {
  const { t } = useTranslation()
  return (
    <button
      ref={ref}
      type="button"
      onClick={onToggle}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      aria-label={`${t('assist.ws.panel.title')}: ${status}`}
      title={t('assist.ws.panel.title')}
      className={cn(
        'relative shrink-0 rounded-full transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:scale-100',
        className,
      )}
    >
      <Orb mood={mood} size={size} agent={agent} />
    </button>
  )
})

/**
 * "Loan Assistant status": what was checked, what still needs the participant, and whether anything has been sent.
 * It only reads the loan's state; nothing in it starts or submits a request. Escape, Close or a tap outside closes
 * it and puts focus back on the orb.
 */
export function StatusPanel({
  s,
  status,
  id,
  onClose,
  trigger,
  centered,
}: {
  s: LoanState
  status: string
  id: string
  onClose: () => void
  trigger: () => HTMLElement | null
  /** Centered under its orb (the welcome's big one) rather than from the header's left edge */
  centered?: boolean
}) {
  const { t } = useTranslation()
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeBtn.current?.focus()
  }, [])

  const close = () => {
    onClose()
    trigger()?.focus()
  }

  // A tap anywhere else closes it
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (panel.current?.contains(target) || trigger()?.contains(target)) return
      onClose()
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [onClose, trigger])

  const checking = s.stage === 'lookup' || s.stage === 'idle'
  const anyChecked = checking || s.checks.done > 0 || !!s.checks.failedAt || !!s.checks.pausedAt
  const needs = needsOf(s)
  const r = s.request
  const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <div
      ref={panel}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        close()
      }}
      className={cn(
        'absolute top-full z-20 mt-2 max-h-[min(70vh,560px)] overflow-y-auto rounded-2xl bg-card p-4 text-left text-card-foreground ring-1 ring-border',
        centered ? 'left-1/2 w-[min(380px,calc(100vw-1.5rem))] -translate-x-1/2' : 'left-3 right-3 sm:left-6 sm:right-auto sm:w-[380px]',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-[15px] font-semibold leading-snug">
            {t('assist.ws.panel.title')}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{status}</p>
        </div>
        <Button ref={closeBtn} type="button" variant="ghost" onClick={close} aria-label={t('assist.ws.panel.close')} className="-mr-1.5 -mt-1 h-8 w-8 shrink-0 rounded-full p-0">
          <X aria-hidden className="!size-4" />
        </Button>
      </div>

      <Section title={t('assist.ws.panel.checked')} aside={anyChecked ? t('assist.ws.checked_count', { done: s.checks.done, count: LOAN_CHECKS.length }) : undefined}>
        {anyChecked ? (
          <ul className="space-y-2">
            {LOAN_CHECKS.map((c, i) => {
              const state = stateOf(s, c, i)
              return (
                <li key={c} className="flex items-start gap-2.5">
                  <Mark state={state} />
                  <span className={cn('text-[13px] leading-snug', state === 'waiting' ? 'text-muted-foreground' : 'text-card-foreground')}>
                    {t(`assist.check.${c}`)}
                    <span className="sr-only">{`, ${t(`assist.ws.check_${state}`)}`}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">{t('assist.ws.panel.checked_none')}</p>
        )}
      </Section>

      <Section title={t('assist.ws.panel.needs')}>
        {needs.length ? (
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-snug marker:text-muted-foreground">
            {needs.map((n) => (
              <li key={n}>{t(`assist.ws.panel.${n}`)}</li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">{t('assist.ws.panel.needs_none')}</p>
        )}
      </Section>

      <Section title={t('assist.ws.panel.submitted')}>
        <p className="text-[13px] leading-snug">
          {r
            ? t(s.decision === 'approved' ? 'assist.ws.panel.submitted_approved' : 'assist.ws.panel.submitted_yes', { ref: r.ref, time: time(r.submittedAt) })
            : s.stage === 'confirming' || s.stage === 'submitting'
              ? t('assist.ws.panel.submitted_sending')
              : t('assist.ws.panel.submitted_none')}
        </p>
      </Section>

      <p className="mt-4 border-t border-border pt-3 text-[12px] leading-snug text-muted-foreground">{t('assist.ws.panel.note')}</p>
    </div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {aside && <span className="text-[12px] tabular-nums text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </section>
  )
}

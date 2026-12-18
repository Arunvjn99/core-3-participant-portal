import type { ReactNode, RefObject } from 'react'
import { Trans } from 'react-i18next'
import { ArrowUp, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/cn'
import type { Agent } from './AssistantOrb'
import { TONE } from './roomStyle'

/**
 * The room both assistants share: a full-screen chat with soft blurred light behind it, a glass welcome card, frosted
 * quick replies and a glowing prompt box. The Loan Assistant's room is soft blue and sky; the Withdrawal
 * Assistant's is soft sky with a hint of teal, to go with its own blob.
 */

/** The soft blurred light behind the conversation, and the glow behind the prompt box */
export function RoomLights({ agent }: { agent: Agent }) {
  const [a, b, c, glow] = TONE[agent].lights
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <span className={cn('absolute -left-40 top-24 h-[520px] w-[520px] rounded-full', a)} />
      <span className={cn('absolute -right-32 top-1/3 h-[560px] w-[560px] rounded-full', b)} />
      <span className={cn('absolute left-1/3 top-1/2 h-[420px] w-[420px] rounded-full', c)} />
      <span className={cn('absolute inset-x-0 bottom-0 h-[50%]', glow)} />
    </div>
  )
}

/**
 * The welcome: the blob, large, over a glass card with a small line, a big two-tone question and the ways to start.
 * `titleKey` is a phrase whose `<1>…</1>` part is drawn in the assistant's gradient.
 */
export function WelcomeCard({ agent, orb, eyebrow, titleKey, hint, children }: { agent: Agent; orb: ReactNode; eyebrow: string; titleKey: string; hint: string; children: ReactNode }) {
  const tone = TONE[agent]
  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="relative z-10 -mb-9">{orb}</div>
      <div className="relative isolate w-full overflow-hidden rounded-[32px] bg-white/55 px-6 pb-7 pt-14 ring-1 ring-white backdrop-blur-xl sm:px-10 sm:pb-9 dark:bg-white/[0.04] dark:ring-white/10">
        <div aria-hidden className={cn('absolute inset-0 -z-10', tone.card)} />
        <p className={cn('text-center text-[12.5px] font-medium tracking-wide', tone.eyebrow)}>{eyebrow}</p>
        <h2 className="mt-3 text-center text-[28px] font-semibold leading-[1.15] tracking-tight text-foreground sm:text-[36px]">
          <Trans i18nKey={titleKey} components={[<span key="0" />, <span key="1" className={cn('bg-clip-text text-transparent', tone.word)} />]} />
        </h2>
        <p className="mt-3 text-center text-[13.5px] text-muted-foreground">{hint}</p>
        {children}
      </div>
    </div>
  )
}

/** A quick reply: a frosted chip with an icon in the assistant's color. Nothing is picked until the participant taps one. */
export function GlassChip({
  agent = 'loan',
  Icon,
  big,
  className,
  children,
  onClick,
}: {
  agent?: Agent
  Icon?: LucideIcon
  big?: boolean
  className?: string
  children: ReactNode
  onClick: () => void
}) {
  const tone = TONE[agent]
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2 border border-white bg-white/70 font-medium text-foreground ring-1 backdrop-blur transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none dark:border-white/10 dark:bg-white/[0.05] dark:ring-white/10 dark:hover:bg-white/10',
        tone.ring,
        big ? 'min-h-12 justify-start rounded-2xl px-4 text-[14px]' : 'min-h-9 rounded-full px-4 text-left text-[13px]',
        className,
      )}
    >
      {Icon && <Icon aria-hidden className={cn('shrink-0', tone.icon, big ? 'h-4 w-4' : 'h-3.5 w-3.5')} />}
      {children}
    </button>
  )
}

/** The prompt box, highlighted like a copilot's, with the promise under it */
export function PromptBox({
  agent,
  inputRef,
  value,
  onChange,
  onSubmit,
  placeholder,
  disabled,
  label,
  sendLabel,
  promise,
}: {
  agent: Agent
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  placeholder: string
  disabled: boolean
  label: string
  sendLabel: string
  promise: string
}) {
  const tone = TONE[agent]
  return (
    <div className="shrink-0">
      <div className="mx-auto w-full max-w-3xl px-4 pb-3 pt-2 sm:px-6">
        <form
          data-agent={agent}
          onSubmit={(e) => {
            e.preventDefault()
            if (value.trim() && !disabled) onSubmit()
          }}
          className="la-composer flex items-center gap-2 rounded-[28px] bg-card p-1.5 pl-4"
        >
          <Sparkles aria-hidden className={cn('h-4 w-4 shrink-0', tone.icon)} />
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            disabled={disabled}
            autoComplete="off"
            enterKeyHint="send"
            className="h-11 min-w-0 flex-1 border-0 bg-transparent px-2.5 text-[15px] shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <Button
            type="submit"
            variant="ghost"
            disabled={disabled || !value.trim()}
            aria-label={sendLabel}
            className={cn('h-10 w-10 shrink-0 rounded-full p-0 text-white hover:opacity-90 disabled:bg-none disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100', tone.send)}
          >
            <ArrowUp aria-hidden className="!size-4" />
          </Button>
        </form>
        <p className="mt-2 flex items-start justify-center gap-1.5 text-center text-[11.5px] leading-snug text-muted-foreground">
          <ShieldCheck aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />
          <span>{promise}</span>
        </p>
      </div>
    </div>
  )
}

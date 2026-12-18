import '../wiring'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, PencilLine, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { AIBubble, UserBubble } from '@/features/ai/components/ChatBubbles'
import { usd } from '@/features/transactions/tx/txData'
import { useTxFlowStore } from '@/features/transactions/tx/txFlowStore'
import { LOAN_IN_REVIEW, latestCard, loanBusy, useAssistant, type LoanCard, type LoanEntry, type LoanState } from '../assistantStore'
import { LOAN_PLAN } from '../services/loanPlan'
import { termsOf } from '../services/planService'
import { AMOUNT_PRESETS, isWelcome, moodOf, type OrbMood } from '../orbState'
import { Orb, OrbButton, StatusPanel } from './AssistantOrb'
import { CheckList } from './LoanChecks'
import { LoanReceipt, PermissionCard, StoppedCard, type PathLinks } from './LoanCards'
import { LoanReviewCard } from './LoanReviewCard'
import { DemoBadge } from './parts'
import { GlassChip, PromptBox, RoomLights, WelcomeCard } from './room'
import { GLASS_BUBBLE, ROOM_HEADER, roomClass, useRoomKeys } from './roomStyle'

const MANUAL_ROUTE = '/transactions/loan'
const HOME_ROUTE = '/loans-withdrawals'
const SUPPORT_ROUTE = '/service-requests?new=1&topic=question'

/** The stages each card is live in: the newest card of its kind is drawn while the loan is in one of them */
const LIVE_IN: Record<Exclude<LoanCard, 'checks'>, LoanState['stage'][]> = {
  permission: ['permission'],
  types: ['type'],
  terms: ['term'],
  review: LOAN_IN_REVIEW,
  receipt: ['receipt'],
  stopped: ['stopped'],
}

/** Replies that turn an amount down: the participant's amount goes back in the composer for them to edit */
const AMOUNT_REJECTED = ['assist.ws.say.amount_below', 'assist.ws.say.amount_above', 'assist.ws.say.amount_above_simple']

/** A card is live when it's the newest of its kind and the loan is still at its step; the checks stay as a record */
const isLive = (s: LoanState, e: LoanEntry) =>
  e.from === 'assistant' && !!e.card && latestCard(s.log, e.card) === e.id && (e.card === 'checks' || LIVE_IN[e.card].includes(s.stage))

/**
 * The Loan Assistant as a full-screen chat, in the layout of a copilot: a clean header, one scrolling conversation and
 * a composer pinned at the bottom. It opens by asking how much the participant would like to borrow; nothing is
 * filled in. Once they say, it checks the fictional 401(k) plan and the details on file, asks only for what's missing
 * (the loan type, then the repayment term, as quick replies), and shows one editable review. Only that review's Confirm button sends a
 * request; the receipt and the request's status follow in the chat. "Continue on My Own" is in the header the whole
 * time; Close keeps the draft and the conversation.
 * The assistant is a blue-violet orb whose motion follows what it is doing, with the same status in words beside it.
 * It is large on the welcome, then sits in the header once the conversation starts; tapping it opens a status panel
 * that only reads the loan's state.
 */
export function LoanWorkspace() {
  const open = useAssistant((x) => x.workspaceOpen)
  if (!open) return null
  return createPortal(<Workspace />, document.body)
}

function Workspace() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const s = useAssistant((x) => x.loan)
  const close = useAssistant((x) => x.closeLoan)
  const titleId = useId()
  const root = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const opener = useRef<Element | null>(null)
  const headerOrb = useRef<HTMLButtonElement>(null)
  const heroOrb = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const [panelOpen, setPanelOpen] = useState(false)
  const closePanel = useCallback(() => setPanelOpen(false), [])
  const togglePanel = () => setPanelOpen((v) => !v)
  const mood = moodOf(s)
  const welcome = isWelcome(s)
  const status = t(`assist.ws.orb.${mood}`)
  // The header orb comes in from the welcome only when the conversation starts here, not when it was already going
  const [startedOnWelcome] = useState(welcome)
  const focusComposer = () => composer.current?.focus()

  const leave = useCallback(
    (to?: string) => {
      close()
      if (to) setTimeout(() => navigate(to), 0)
    },
    [close, navigate],
  )

  /** The participant's own path: the existing loan workflow, with whatever they've already chosen carried over */
  const onMyOwn = useCallback(() => {
    const l = useAssistant.getState().loan
    if (l.stage === 'receipt') return leave(HOME_ROUTE)
    const carry: Record<string, unknown> = {}
    if (l.amount !== undefined) carry.amount = l.amount
    if (l.months !== undefined) carry.months = l.months
    if (Object.keys(carry).length) useTxFlowStore.getState().patch('loan', { kind: 'general', ...carry })
    leave(MANUAL_ROUTE)
  }, [leave])

  const links: PathLinks = { manual: onMyOwn, support: () => leave(SUPPORT_ROUTE) }

  // Opening: remember where focus was, keep the page behind still, and put focus where the participant answers
  useEffect(() => {
    opener.current = document.activeElement
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const input = composer.current
    if (input && !input.disabled) input.focus()
    else root.current?.querySelector<HTMLElement>(`#${CSS.escape(titleId)}`)?.focus()
    return () => {
      document.body.style.overflow = prev
      if (opener.current instanceof HTMLElement) opener.current.focus()
    }
  }, [titleId])

  // New turns: show them from the first one, so the participant's own words lead into the answer. When the
  // assistant is asking for an amount, focus goes back to the composer; a new step's card takes focus otherwise.
  const log = s.log
  const seen = useRef<number | null>(null)
  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    const first = seen.current === null
    const loan = useAssistant.getState().loan
    const from = first ? Math.max(0, log.findLastIndex((e) => e.from === 'assistant' && e.card !== 'checks' && isLive(loan, e))) : seen.current!
    seen.current = log.length
    const added = log.slice(from)
    if (!added.length) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = added.findLast((e) => e.from === 'assistant' && !!e.card && e.card !== 'checks')
    const el = box.querySelector<HTMLElement>(`[data-entry="${added[0].id}"]`)
    if (step && el) el.scrollIntoView({ block: 'start', behavior: first || reduce ? 'auto' : 'smooth' })
    else box.scrollTo({ top: box.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
    if (first) return
    if (loan.stage === 'amount') composer.current?.focus({ preventScroll: true })
    else if (step && document.activeElement !== composer.current) box.querySelector<HTMLElement>(`[data-entry="${step.id}"]`)?.focus({ preventScroll: true })
  }, [log])

  // Esc closes (the draft stays); Tab stays inside the assistant
  const onKeyDown = useRoomKeys(root, titleId, leave)

  const lastSaid = log.findLast((e) => e.from === 'assistant')
  // An amount the plan turned down: the participant's own words (their last message, before the checks if those ran
  // first), back in the composer to edit
  const lastIndex = lastSaid ? log.indexOf(lastSaid) : -1
  const before = lastIndex > 0 ? log.slice(0, lastIndex).findLast((e) => e.from === 'user') : undefined
  const seed = lastSaid && AMOUNT_REJECTED.includes(lastSaid.key) && before && 'text' in before ? { id: lastSaid.id, text: before.text } : undefined

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-app-blocking-overlay
      data-core-ai-ignore-overlay
      onKeyDown={onKeyDown}
      className={roomClass('loan')}
    >
      {/* A soft blue room: blurred blue and sky light, and the Manage Plan cards' glow behind the composer */}
      <RoomLights agent="loan" />
      {/* Header: who this is and what it's doing, the way out on your own, and Close (which keeps the draft) */}
      <header className={ROOM_HEADER}>
        <div className="relative mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          {!welcome && (
            <OrbButton
              ref={headerOrb}
              mood={mood}
              size="md"
              status={status}
              open={panelOpen}
              panelId={panelId}
              onToggle={togglePanel}
              className={startedOnWelcome ? 'la-orb-arrive' : undefined}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 id={titleId} tabIndex={-1} className="truncate text-[16px] font-semibold tracking-tight text-card-foreground focus:outline-none">
                {t('assist.ws.title')}
              </h1>
              <DemoBadge className="px-1.5 py-0 text-[10px]" />
            </div>
            <p className="truncate text-[12.5px] text-muted-foreground">
              <span data-orb-status className={cn('font-medium text-card-foreground/80', (mood === 'checking' || mood === 'working') && 'la-shimmer')}>
                {status}
              </span>
              <span className="hidden sm:inline">{` · ${t('assist.ws.plan', { name: LOAN_PLAN.name, id: LOAN_PLAN.id })}`}</span>
            </p>
          </div>
          <Button type="button" variant="outline" onClick={onMyOwn} className="hidden h-10 rounded-full px-5 text-[13.5px] sm:inline-flex">
            {t('assist.ws.own')}
          </Button>
          <Button type="button" variant="ghost" onClick={() => leave()} aria-label={t('assist.ws.close')} title={t('assist.ws.close')} className="h-10 w-10 shrink-0 rounded-full p-0">
            <X aria-hidden className="!size-5" />
          </Button>
          {panelOpen && !welcome && <StatusPanel s={s} status={status} id={panelId} onClose={closePanel} trigger={() => headerOrb.current} />}
        </div>
        {/* Phones: the same way out, on its own line so it never gets squeezed off */}
        <div className="flex items-center justify-between gap-3 border-t border-white/70 px-4 py-2 sm:hidden dark:border-white/10">
          <span className="text-[12.5px] text-muted-foreground">{t('assist.ws.own_lead')}</span>
          <Button type="button" variant="outline" onClick={onMyOwn} className="h-9 shrink-0 rounded-full px-4 text-[13px]">
            {t('assist.ws.own')}
          </Button>
        </div>
      </header>

      {/* The conversation */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        {welcome && lastSaid ? (
          // The welcome: the blob, large, over a glass card with the first question and amounts to pick or type
          <WelcomeCard
            agent="loan"
            orb={
              <>
                <OrbButton ref={heroOrb} mood={mood} size="lg" status={status} open={panelOpen} panelId={panelId} onToggle={togglePanel} />
                {panelOpen && <StatusPanel s={s} status={status} id={panelId} onClose={closePanel} trigger={() => heroOrb.current} centered />}
              </>
            }
            eyebrow={t('assist.ws.welcome_eyebrow')}
            titleKey="assist.ws.welcome_title"
            hint={t('assist.ws.amounts.hint')}
          >
            <AmountReplies onCustom={focusComposer} big className="mt-7" />
          </WelcomeCard>
        ) : (
          <ol className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6" aria-label={t('assist.conversation')}>
            {log.map((e) => {
              const last = e.id === lastSaid?.id
              return (
                <Turn
                  key={e.id}
                  entry={e}
                  s={s}
                  links={links}
                  onClose={() => leave()}
                  isLast={last}
                  mood={last && (mood === 'checking' || mood === 'input' || mood === 'working') ? mood : 'idle'}
                  onCustom={focusComposer}
                />
              )
            })}
          </ol>
        )}
      </div>
      {/* What the assistant just said, for screen readers */}
      <Announcer entry={lastSaid} />

      <Composer s={s} inputRef={composer} seed={seed} />
    </div>
  )
}

function Turn({
  entry: e,
  s,
  links,
  onClose,
  isLast,
  mood,
  onCustom,
}: {
  entry: LoanEntry
  s: LoanState
  links: PathLinks
  onClose: () => void
  isLast: boolean
  mood: OrbMood
  onCustom: () => void
}) {
  const { t } = useTranslation()
  const reset = useAssistant((x) => x.resetLoan)
  const vars = useVars('vars' in e ? e.vars : undefined)

  if (e.from === 'user')
    return (
      <li data-entry={e.id} className="scroll-mt-4">
        <UserBubble>{'text' in e ? e.text : t(e.key, vars)}</UserBubble>
      </li>
    )

  const card = isLive(s, e) ? e.card : undefined
  const welcomeBack = isLast && e.key.startsWith('assist.ws.resumed') && !loanBusy(s) && s.stage !== 'receipt'

  return (
    <li data-entry={e.id} tabIndex={-1} className="flex scroll-mt-4 gap-3 focus:outline-none">
      <Orb mood={mood} />
      <div className="min-w-0 flex-1 space-y-3">
        <AIBubble className={cn('w-fit max-w-full', GLASS_BUBBLE)}>
          {t(e.key, vars)}
          {welcomeBack && (
            <>
              {' '}
              <Button type="button" variant="link" onClick={() => void reset()} className="h-auto p-0 align-baseline text-sm font-semibold">
                {t('assist.ws.start_over')}
              </Button>
            </>
          )}
        </AIBubble>
        {card === 'checks' && <CheckList s={s} />}
        {card === 'permission' && <PermissionCard />}
        {card === 'types' && <TypeReplies s={s} />}
        {card === 'terms' && <TermReplies s={s} />}
        {card === 'review' && <LoanReviewCard />}
        {card === 'receipt' && <LoanReceipt onDone={onClose} />}
        {card === 'stopped' && s.stop && <StoppedCard stop={s.stop} links={links} onRetry={() => void reset()} />}
        {isLast && s.stage === 'amount' && <AmountReplies onCustom={onCustom} />}
      </div>
    </li>
  )
}

/**
 * Amounts as quick replies on the amount question: round figures within what the plan allows, none picked, plus
 * Custom Amount, which puts the participant in the composer to type their own. A tapped amount reads as their words.
 */
function AmountReplies({ onCustom, big, className }: { onCustom: () => void; big?: boolean; className?: string }) {
  const { t } = useTranslation()
  const sendLoan = useAssistant((x) => x.sendLoan)
  return (
    <div role="group" aria-label={t('assist.ws.amounts.label')} className={cn(big ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3' : 'flex flex-wrap gap-2', className)}>
      {AMOUNT_PRESETS.map((n) => (
        <GlassChip key={n} big={big} Icon={Banknote} onClick={() => void sendLoan(usd(n))} className="tabular-nums">
          {usd(n)}
        </GlassChip>
      ))}
      <GlassChip big={big} Icon={PencilLine} onClick={onCustom} className={big ? 'col-span-2 sm:col-span-1' : undefined}>
        {t('assist.ws.amounts.custom')}
      </GlassChip>
    </div>
  )
}

/** The plan's loan types as quick replies: in the plan's order, none picked, none marked */
function TypeReplies({ s }: { s: LoanState }) {
  const { t } = useTranslation()
  const chooseType = useAssistant((x) => x.chooseType)
  return (
    <div role="group" aria-label={t('assist.ws.types_label')} className="flex flex-wrap gap-2">
      {(s.lookup?.types ?? []).map(({ id }) => (
        <GlassChip key={id} onClick={() => chooseType(id)}>
          {t(`assist.type.${id}`)}
        </GlassChip>
      ))}
    </div>
  )
}

/** The repayment terms the chosen type allows, as quick replies: in order, none picked, none marked */
function TermReplies({ s }: { s: LoanState }) {
  const { t } = useTranslation()
  const chooseTerm = useAssistant((x) => x.chooseTerm)
  const terms = s.lookup ? termsOf(s.lookup, s.loanType) : []
  return (
    <div role="group" aria-label={t('assist.ws.terms_label')} className="flex flex-wrap gap-2">
      {terms.map((m) => (
        <GlassChip key={m} onClick={() => chooseTerm(m)}>
          {t('assist.term', { count: m / 12 })}
        </GlassChip>
      ))}
    </div>
  )
}

function Announcer({ entry }: { entry?: LoanEntry }) {
  const { t } = useTranslation()
  const vars = useVars(entry && 'vars' in entry ? entry.vars : undefined)
  return (
    <p className="sr-only" aria-live="polite">
      {entry?.from === 'assistant' ? t(entry.key, vars) : ''}
    </p>
  )
}

/** The composer: an amount, a term or a question. Nothing typed here ever sends a request. */
function Composer({ s, inputRef, seed }: { s: LoanState; inputRef: RefObject<HTMLInputElement | null>; seed?: { id: number; text: string } }) {
  const { t } = useTranslation()
  const sendLoan = useAssistant((x) => x.sendLoan)
  const [text, setText] = useState('')
  // An amount the plan turned down comes back here, as the participant typed it, for them to edit
  const [seeded, setSeeded] = useState<number | undefined>(undefined)
  if (seed && seed.id !== seeded) {
    setSeeded(seed.id)
    setText(seed.text)
  }
  const busy = loanBusy(s)
  const step = s.stage === 'amount' || s.stage === 'type' || s.stage === 'term' || s.stage === 'review' ? s.stage : 'other'
  const placeholder = busy ? t('assist.ws.ph_wait') : t(`assist.ws.ph_${step}`)

  return (
    <PromptBox
      agent="loan"
      inputRef={inputRef}
      value={text}
      onChange={setText}
      onSubmit={() => {
        void sendLoan(text)
        setText('')
      }}
      placeholder={placeholder}
      disabled={busy}
      label={t('assist.composer_label')}
      sendLabel={t('assist.ws.send')}
      promise={t('assist.ws.promise')}
    />
  )
}

/** The entry's raw values, formatted for the words around them */
function useVars(vars: Record<string, string | number> | undefined) {
  const { t } = useTranslation()
  if (!vars) return undefined
  const money = new Set(['amount', 'min', 'max', 'limit', 'owed', 'vested', 'total', 'transaction', 'tpa', 'eft', 'redemption'])
  return Object.fromEntries(
    Object.entries(vars).map(([k, v]) => {
      if (money.has(k)) return [k, usd(Number(v))]
      // A loan type in a sentence ("your home loan"), or on its own as the participant's reply ("Home Loan")
      if (k === 'type') return [k, v ? t(`assist.type.${v}`).toLowerCase() : '']
      if (k === 'kind') return [k, t(`assist.type.${v}`)]
      if (k === 'months') return [k, t('assist.term', { count: Number(v) / 12 }).toLowerCase()]
      if (k === 'rate' || k === 'was') return [k, `${v}%`]
      if (k === 'pay') return [k, t(`profile.d.payroll_${v}`).toLowerCase()]
      if (k === 'time') return [k, new Date(Number(v)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })]
      return [k, v]
    }),
  )
}

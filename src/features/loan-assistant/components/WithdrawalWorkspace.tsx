import '../wiring'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { AIBubble, UserBubble } from '@/features/ai/components/ChatBubbles'
import { usd } from '@/features/transactions/tx/txData'
import { useTxFlowStore } from '@/features/transactions/tx/txFlowStore'
import { useAssistant } from '../assistantStore'
import { LOAN_PLAN } from '../services/loanPlan'
import { WITHDRAWAL_PLAN } from '../services/withdrawalPlan'
import { WD_CHECKS, latestWdCard, useWithdrawal, wdBusy, type WdCard, type WdEntry, type WdStage, type WdState } from '../withdrawalStore'
import type { OrbMood } from '../orbState'
import { Orb } from './AssistantOrb'
import { DemoBadge, LookupCard } from './parts'
import { GlassChip, PromptBox, RoomLights, WelcomeCard } from './room'
import { GLASS_BUBBLE, ROOM_HEADER, roomClass, useRoomKeys } from './roomStyle'
import { WdAmountReplies, WdPaymentReplies, WdReceipt, WdReviewCard, WdTypesCard } from './WithdrawalFlowCards'

const MANUAL_ROUTE = '/transactions/withdrawal'

/** The stages each card is live in: the newest card of its kind is drawn while the withdrawal is in one of them */
const LIVE_IN: Record<Exclude<WdCard, 'checks'>, WdStage[]> = {
  types: ['type'],
  amounts: ['amount'],
  payments: ['payment'],
  review: ['review', 'submitting', 'receipt'],
  receipt: ['receipt'],
}

const isLive = (s: WdState, e: WdEntry) =>
  e.from === 'assistant' && !!e.card && latestWdCard(s.log, e.card) === e.id && (e.card === 'checks' || LIVE_IN[e.card].includes(s.stage))

const MOOD: Record<WdStage, Exclude<OrbMood, 'idle'>> = {
  welcome: 'ready',
  lookup: 'checking',
  type: 'input',
  amount: 'input',
  payment: 'input',
  review: 'review',
  submitting: 'working',
  receipt: 'submitted',
}

/**
 * The Withdrawal Assistant as a full-screen chat, in the same room as the Loan Assistant but in soft sky with a hint of teal,
 * with its own blob: a jelly bean that tilts and wobbles. It opens on a welcome card; once the participant starts, it checks
 * the fictional plan's withdrawal rules and what's on file, then asks for the type, the amount and how to be paid, as
 * quick replies, and shows one editable estimate with the taxes, fees, what they'd receive and the forms to sign. Only
 * that estimate's Confirm & Submit button sends a request; the receipt and where it stands follow in the chat. It never
 * says whether to withdraw. "Continue on My Own" is in the header the whole time; Close keeps the conversation.
 */
export function WithdrawalWorkspace() {
  const open = useAssistant((x) => x.withdrawalOpen)
  if (!open) return null
  return createPortal(<Workspace />, document.body)
}

function Workspace() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const s = useWithdrawal((x) => x.wd)
  const close = useAssistant((x) => x.closeWithdrawal)
  const { greet, begin, send } = useWithdrawal.getState()
  const titleId = useId()
  const root = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const opener = useRef<Element | null>(null)
  const [text, setText] = useState('')

  const mood = MOOD[s.stage]
  const status = t(`assist.w.orb.${mood}`)
  const welcome = s.stage === 'welcome'
  const [startedOnWelcome] = useState(welcome)
  const busy = wdBusy(s)
  const focusComposer = () => composer.current?.focus()

  // The greeting, the first time
  useEffect(() => greet(), [greet])

  const leave = useCallback(
    (to?: string) => {
      close()
      if (to) setTimeout(() => navigate(to), 0)
    },
    [close, navigate],
  )

  /** The participant's own path: the withdrawal request, with what they've chosen carried over where it fits */
  const onMyOwn = () => {
    const w = useWithdrawal.getState().wd
    if (w.stage === 'receipt') return leave('/loans-withdrawals')
    const carry: Record<string, unknown> = {}
    if (w.type === 'hardship') carry.kind = 'hardship'
    if (w.amount !== undefined) carry.amount = w.amount
    if (w.payment) carry.method = w.payment
    if (Object.keys(carry).length) useTxFlowStore.getState().patch('withdrawal', carry)
    leave(MANUAL_ROUTE)
  }

  // Opening: remember where focus was, keep the page behind still, and put focus in the prompt box
  useEffect(() => {
    opener.current = document.activeElement
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    composer.current?.focus()
    return () => {
      document.body.style.overflow = prev
      if (opener.current instanceof HTMLElement) opener.current.focus()
    }
  }, [])

  const onKeyDown = useRoomKeys(root, titleId, leave)

  // Esc still closes when a tapped card has been replaced and focus has fallen back to the page
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (document.activeElement === document.body || !document.activeElement)) leave()
    }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [leave])

  // New turns: a new step's card comes into view from the turn that led to it; anything else scrolls to the end.
  // While the assistant asks for an amount, focus goes back to the prompt box.
  const log = s.log
  const seen = useRef<number | null>(null)
  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    const first = seen.current === null
    const from = first ? Math.max(0, log.length - 2) : seen.current!
    seen.current = log.length
    const added = log.slice(from)
    if (!added.length) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = added.findLast((e) => e.from === 'assistant' && (e.card === 'types' || e.card === 'review' || e.card === 'receipt'))
    const el = step ? box.querySelector<HTMLElement>(`[data-entry="${added[0].id}"]`) : null
    if (el) el.scrollIntoView({ block: 'start', behavior: first || reduce ? 'auto' : 'smooth' })
    else box.scrollTo({ top: box.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
    if (!first && useWithdrawal.getState().wd.stage === 'amount') composer.current?.focus({ preventScroll: true })
  }, [log])

  const lastSaid = log.findLast((e) => e.from === 'assistant')
  const step = s.stage === 'welcome' || s.stage === 'type' || s.stage === 'amount' || s.stage === 'payment' || s.stage === 'review' ? s.stage : 'other'
  const placeholder = busy ? t('assist.ws.ph_wait') : t(`assist.wd.ph.${step}`)

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-labelledby={titleId} data-app-blocking-overlay data-core-ai-ignore-overlay data-chat="withdrawal" onKeyDown={onKeyDown} className={roomClass('withdrawal')}>
      {/* A soft sky room: blurred sky and blue light with a hint of teal, and a glow behind the prompt box */}
      <RoomLights agent="withdrawal" />
      <header className={ROOM_HEADER}>
        <div className="relative mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          {!welcome && <Orb agent="withdrawal" size="md" mood={mood} className={startedOnWelcome ? 'la-orb-arrive' : undefined} />}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 id={titleId} tabIndex={-1} className="truncate text-[16px] font-semibold tracking-tight text-card-foreground focus:outline-none">
                {t('assist.w.assistant')}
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
          <Button type="button" variant="ghost" onClick={() => leave()} aria-label={t('assist.w.close')} title={t('assist.w.close')} className="h-10 w-10 shrink-0 rounded-full p-0">
            <X aria-hidden className="!size-5" />
          </Button>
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
      <div ref={scroller} data-chat-scroll className="min-h-0 flex-1 overflow-y-auto">
        {welcome ? (
          <WelcomeCard
            agent="withdrawal"
            orb={
              <span role="img" aria-label={`${t('assist.w.assistant')}: ${status}`}>
                <Orb agent="withdrawal" size="lg" mood={mood} />
              </span>
            }
            eyebrow={t('assist.w.welcome_eyebrow')}
            titleKey="assist.w.welcome_title"
            hint={t('assist.w.welcome_hint')}
          >
            <div role="group" aria-label={t('assist.w.start_label')} className="mt-7 flex justify-center">
              <GlassChip agent="withdrawal" big Icon={Search} onClick={() => void begin()} className="min-w-[240px] justify-center">
                {t('assist.wd.reply.begin')}
              </GlassChip>
            </div>
          </WelcomeCard>
        ) : (
          <ol className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6" aria-label={t('assist.conversation')}>
            {log.map((e) => {
              const last = e.id === lastSaid?.id
              return <Turn key={e.id} entry={e} s={s} mood={last && (mood === 'checking' || mood === 'input' || mood === 'working') ? mood : 'idle'} onCustom={focusComposer} onClose={() => leave()} />
            })}
          </ol>
        )}
      </div>
      {/* What the assistant just said, for screen readers */}
      <Announcer entry={lastSaid} />

      <PromptBox
        agent="withdrawal"
        inputRef={composer}
        value={text}
        onChange={setText}
        onSubmit={() => {
          void send(text)
          setText('')
        }}
        placeholder={placeholder}
        disabled={busy}
        label={t('assist.composer_label')}
        sendLabel={t('assist.ws.send')}
        promise={t('assist.w.promise')}
      />
    </div>
  )
}

function Turn({ entry: e, s, mood, onCustom, onClose }: { entry: WdEntry; s: WdState; mood: OrbMood; onCustom: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const vars = useVars('vars' in e ? e.vars : undefined)
  if (e.from === 'user')
    return (
      <li data-entry={e.id} className="scroll-mt-4">
        <UserBubble>{'text' in e ? e.text : t(e.key, vars)}</UserBubble>
      </li>
    )
  const card = isLive(s, e) ? e.card : undefined
  return (
    <li data-entry={e.id} tabIndex={-1} className="flex scroll-mt-4 gap-3 focus:outline-none">
      <Orb agent="withdrawal" mood={mood} />
      <div className="min-w-0 flex-1 space-y-3">
        <AIBubble className={cn('w-fit max-w-full', GLASS_BUBBLE)}>{t(e.key, vars)}</AIBubble>
        {card === 'checks' && <Checks s={s} />}
        {card === 'types' && <WdTypesCard active={s.stage === 'type'} />}
        {card === 'amounts' && <WdAmountReplies onCustom={onCustom} />}
        {card === 'payments' && <WdPaymentReplies />}
        {card === 'review' && <WdReviewCard />}
        {card === 'receipt' && <WdReceipt onDone={onClose} />}
      </div>
    </li>
  )
}

/** The checks, kept to one line, with what each found behind Details */
function Checks({ s }: { s: WdState }) {
  const { t } = useTranslation()
  const L = s.lookup
  const value = (c: string) => {
    if (!L) return undefined
    switch (c) {
      case 'types':
        return t('assist.wd.check_v.types', { open: L.types.filter((x) => x.open).length, total: L.types.length })
      case 'employment':
        return t('assist.wd.check_v.employment', { age: L.age })
      case 'balance':
        return t('assist.wd.check_v.balance', { vested: usd(L.vested), balance: usd(L.balance) })
      case 'taxes':
        return t('assist.wd.check_v.taxes', { federal: `${WITHDRAWAL_PLAN.federalPct}%`, state: `${WITHDRAWAL_PLAN.statePct}%` })
      case 'fees':
        return t('assist.wd.check_v.fees', { payment: usd(WITHDRAWAL_PLAN.paymentFee.eft), withdrawal: usd(WITHDRAWAL_PLAN.withdrawalFee) })
      case 'payout':
        return t('assist.wd.check_v.payout', { bank: `${L.payout.bankName} ••${L.payout.last4}` })
      case 'documents':
        return t('assist.wd.check_v.documents', { count: WITHDRAWAL_PLAN.documents.length })
    }
  }
  return <LookupCard checks={[...WD_CHECKS]} done={s.checksDone} labelFor={(c) => t(`assist.wd.check.${c}`)} valueFor={value} />
}

function Announcer({ entry }: { entry?: WdEntry }) {
  const { t } = useTranslation()
  const vars = useVars(entry && 'vars' in entry ? entry.vars : undefined)
  return (
    <p className="sr-only" aria-live="polite">
      {entry?.from === 'assistant' ? t(entry.key, vars) : ''}
    </p>
  )
}

/** The entry's raw values, formatted for the words around them */
function useVars(vars: Record<string, string | number> | undefined) {
  const { t } = useTranslation()
  if (!vars) return undefined
  const money = new Set(['amount', 'min', 'max', 'fee'])
  return Object.fromEntries(
    Object.entries(vars).map(([k, v]) => {
      if (money.has(k)) return [k, usd(Number(v))]
      if (k === 'type') return [k, t(`assist.wd.type.${v}`)]
      return [k, v]
    }),
  )
}

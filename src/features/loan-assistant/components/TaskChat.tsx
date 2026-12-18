import '../wiring'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { AIBubble, CoreAIAvatar, UserBubble } from '@/features/ai/components/ChatBubbles'
import { useTxFlowStore } from '@/features/transactions/tx/txFlowStore'
import { useAssistant, type Msg, type ReplyId, type Task, type WithdrawalStage } from '../assistantStore'
import type { PathLinks } from './LoanCards'
import { WithdrawalBlockedCard, WithdrawalOptionsCard, WithdrawalReadyCard } from './WithdrawalCards'
import { DemoBadge, LookupCard } from './parts'
import { Orb } from './AssistantOrb'
import { withdrawalMood } from '../orbState'

/**
 * The withdrawal conversation, in the Withdrawal Assistant's full-screen room (and in Ask CORE AI's task mode): frosted
 * bubbles and quick replies, with the typed cards (lookup, options) inline in the one transcript. Scripted over a
 * fictional plan: it looks things up, explains rules and figures, and leaves every decision to the participant.
 * Loans have their own full-screen workspace (LoanWorkspace) instead of a conversation.
 */

const MANUAL_ROUTE: Record<Task, string> = { loan: '/transactions/loan', withdrawal: '/transactions/withdrawal' }
const SUPPORT_ROUTE = '/service-requests?new=1&topic=question'

/** Cards tall enough that the chat scrolls to where they start, not to the end of the conversation */
const TALL = new Set(['w_options'])

/** The chat header's title for a task conversation: Core AI, the Demo badge, and the task */
export function TaskTitle() {
  const { t } = useTranslation()
  const task = useAssistant((x) => x.task)
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <p className="text-sm font-bold text-foreground">{task === 'withdrawal' ? t('assist.w.assistant') : 'Core AI'}</p>
        <DemoBadge className="px-1.5 py-0 text-[10px]" />
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {t(task === 'loan' ? 'tx.center.loan_title' : 'tx.center.withdraw_title')}
      </p>
    </div>
  )
}

/** The header's character for a task conversation: the Withdrawal Assistant's blob, moving with what it's doing */
export function TaskAvatar() {
  const task = useAssistant((x) => x.task)
  const stage = useAssistant((x) => x.withdrawal.stage)
  if (task !== 'withdrawal') return <CoreAIAvatar size="md" />
  return <Orb agent="withdrawal" size="md" mood={withdrawalMood(stage)} />
}

/** The transcript and its suggestions. `onNavigate` leaves the chat for a page (the form, support). */
export function TaskTranscript({ onNavigate }: { onNavigate: (to: string) => void }) {
  const task = useAssistant((x) => x.task)
  const conv = useAssistant((x) => x.withdrawal)
  const links: PathLinks = { manual: () => onNavigate(MANUAL_ROUTE[task]), support: () => onNavigate(SUPPORT_ROUTE) }
  const continueWithdrawal = () => {
    const w = useAssistant.getState().withdrawal
    if (!w.selected) return
    useTxFlowStore.getState().patch('withdrawal', { kind: w.selected, ...(w.reason ? { reason: w.reason } : {}) })
    onNavigate(MANUAL_ROUTE.withdrawal)
  }
  return <Transcript task={task} messages={conv.messages} replies={conv.replies} stage={conv.stage} links={links} onContinueWithdrawal={continueWithdrawal} />
}

/** Scrolls the conversation, and only the conversation, so a message's top (or the end) is in view */
function reveal(box: HTMLElement | null, el: HTMLElement | undefined, block: 'start' | 'end', reduce: boolean | null) {
  if (!box) return
  const behavior = reduce ? 'auto' : 'smooth'
  if (block === 'end' || !el) return box.scrollTo({ top: box.scrollHeight, behavior })
  const top = box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12
  box.scrollTo({ top: Math.max(0, top), behavior })
}

function Transcript({
  task,
  messages,
  replies,
  stage,
  links,
  onContinueWithdrawal,
}: {
  task: Task
  messages: Msg[]
  replies: ReplyId[]
  stage: string
  links: PathLinks
  onContinueWithdrawal: () => void
}) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const list = useRef<HTMLOListElement>(null)
  const refs = useRef(new Map<number, HTMLElement>())
  const seen = useRef<{ task: Task; count: number; replies: number }>({ task, count: messages.length, replies: replies.length })

  // New messages come into view: a tall card from its start (with what led to it), anything else at the end.
  // Suggestions that arrive on their own scroll to the end too.
  useLayoutEffect(() => {
    const prev = seen.current
    seen.current = { task, count: messages.length, replies: replies.length }
    const box = list.current?.closest<HTMLElement>('[data-chat-scroll]') ?? null
    if (prev.task !== task) return reveal(box, undefined, 'end', true)
    if (messages.length <= prev.count) {
      if (replies.length > prev.replies) reveal(box, undefined, 'end', reduce)
      return
    }
    const fresh = messages.slice(prev.count)
    const tall = fresh.some((m) => 'type' in m && TALL.has(m.type))
    reveal(box, tall ? refs.current.get(fresh[0].id) : undefined, tall ? 'start' : 'end', reduce)
  }, [messages, replies, task, reduce])

  const lastOf = (type: string) => [...messages].reverse().find((m) => 'type' in m && m.type === type)?.id
  const lastAssistant = [...messages].reverse().find((m) => m.from === 'assistant')?.id

  return (
    <>
      <ol ref={list} aria-label={t('assist.conversation')} aria-live="polite">
        {messages.map((m, i) => {
          const ref = (el: HTMLElement | null) => {
            if (el) refs.current.set(m.id, el)
            else refs.current.delete(m.id)
          }
          // Messages from the same side run together; the avatar shows once, on the first of a run
          const sameRun = i > 0 && messages[i - 1].from === m.from
          const latest = 'type' in m && lastOf(m.type) === m.id
          const lastAI = m.id === lastAssistant
          const mood = lastAI ? withdrawalMood(stage as WithdrawalStage) : 'idle'
          const live = mood === 'checking' || mood === 'input' ? mood : 'idle'
          return (
            <li key={m.id} ref={ref} className={cn(i > 0 && (sameRun ? 'mt-2' : 'mt-4'))}>
              {m.from === 'user' ? (
                <UserBubble>{'text' in m ? m.text : t(m.key, m.vars)}</UserBubble>
              ) : m.type === 'text' ? (
                <AIRow avatar={!sameRun} mood={live}>
                  <AIBubble className="border-white/90 bg-white/75 backdrop-blur dark:border-white/10 dark:bg-white/[0.05]">{t(m.key, m.vars)}</AIBubble>
                </AIRow>
              ) : (
                <AIRow avatar={!sameRun} wide mood={live}>
                  {m.type === 'lookup' ? (
                    <LookupCard checks={m.checks} done={m.done} failedAt={m.failedAt} labelFor={(c) => t(`assist.w.check.${c}`)} />
                  ) : m.type === 'w_options' ? (
                    <WithdrawalOptionsCard onlyAvailable={m.onlyAvailable} active={latest && ['options', 'reason', 'ready', 'blocked'].includes(stage)} />
                  ) : m.type === 'w_blocked' ? (
                    <WithdrawalBlockedCard kind={m.kind} active={stage === 'blocked' && latest} links={links} />
                  ) : m.type === 'w_ready' ? (
                    <WithdrawalReadyCard active={stage === 'ready' && latest} onContinue={onContinueWithdrawal} />
                  ) : null}
                </AIRow>
              )}
            </li>
          )
        })}
      </ol>
      <Suggestions replies={replies} />
    </>
  )
}

/** Core AI's side of the conversation: the avatar column, then a bubble or a card */
function AIRow({ avatar, wide, mood, children }: { avatar: boolean; wide?: boolean; mood: 'idle' | 'checking' | 'input'; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      {avatar ? <Orb agent="withdrawal" mood={mood} /> : <span aria-hidden className="w-7 shrink-0" />}
      <div className={cn('min-w-0', wide ? 'flex-1' : 'max-w-[85%]')}>{children}</div>
    </div>
  )
}

/** Suggestions and quick replies, as Core AI's chips: nothing is sent until the participant taps one */
function Suggestions({ replies }: { replies: ReplyId[] }) {
  const { t } = useTranslation()
  const reply = useAssistant((x) => x.reply)
  if (!replies.length) return null
  const label = (r: ReplyId) => (r.startsWith('reason_') ? t(`tx.withdrawal.${r}`) : t(`assist.reply.${r}`))
  return (
    <div role="group" aria-label={t('assist.suggestions')} className="mt-2.5 flex flex-wrap gap-1.5 pl-10">
      {replies.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => void reply(r)}
          className="inline-flex min-h-9 items-center rounded-full border border-white bg-white/70 px-3.5 py-1.5 text-left text-[13px] font-medium text-foreground ring-1 ring-teal-200/60 backdrop-blur transition-colors hover:bg-white hover:ring-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none dark:border-white/10 dark:bg-white/[0.05] dark:ring-white/10 dark:hover:bg-white/10"
        >
          {label(r)}
        </button>
      ))}
    </div>
  )
}

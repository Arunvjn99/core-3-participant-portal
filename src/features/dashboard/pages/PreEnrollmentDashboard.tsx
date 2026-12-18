import { useEffect, useReducer, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ADVISOR } from '@/features/advisors/advisorProfile'
import { AdvisorAvatar } from '@/features/advisors/AdvisorAvatar'
import { AppIcon } from '@/design-system/icons'
import { ArrowUp, ChevronRight, GraduationCap, Headset, PlayCircle, SlidersHorizontal, Zap } from 'lucide-react'
import { AnimatedPage } from '@/design-system/motion/AnimatedPage'
import { useAIStore } from '@/core/store/aiStore'
import { useAuth } from '@/core/hooks/useAuth'
import { useUser } from '@/core/hooks/useUser'
import { EnrollmentPersonalizationModal } from '../components/EnrollmentPersonalizationModal'
import { LIBRARY_CARD_BG, LIBRARY_CARD_RING, LIBRARY_DESC, LIBRARY_LABEL, LIBRARY_PILL_DARK, LibraryArt } from '../components/LearningHubArt'
import AdvisorModal from '@/features/advisors/AdvisorModal'
import { PlanVideoModal } from '../components/PlanVideoModal'
import { PLAN_CONFIG } from '@/features/enrollment/agent/planConfig'
import { formatFirstNameForDisplay, getAuthenticatedFirstName } from '@/lib/userDisplayName'
import { useDemoPersona } from '@/features/demo/demoStore'
import { PersonaNotice } from '@/features/demo/PersonaNotice'
import { personaDates } from '@/features/demo/personas'

/**
 * The dashboard before enrollment. A first-time user has no data worth charting, so the banner carries one message and one
 * action, with the reasons and the ways to get help below it.
 */

const ease = [0.22, 1, 0.36, 1] as const

type DayPeriod = 'morning' | 'afternoon' | 'evening'

function getLocalDayPeriod(): DayPeriod {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  return 'evening'
}

const HERO_TIME_GREETING_KEYS: Record<DayPeriod, { generic: string; withName: string }> = {
  morning: { generic: 'hero.greeting_morning', withName: 'hero.greeting_morning_with_name' },
  afternoon: { generic: 'hero.greeting_afternoon', withName: 'hero.greeting_afternoon_with_name' },
  evening: { generic: 'hero.greeting_evening', withName: 'hero.greeting_evening_with_name' },
}

/** Enrich (enrich.org), the financial-learning partner behind the lead card */
const ENRICH_URL = 'https://enrich.org/'

/** Makes a whole card respond to its one real button, so it stays one stop for keyboards and screen readers. */
const stretchedAction =
  "after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary"
/** The expert card wears a soft cyan wash, faint glow on navy in dark mode. Core AI sits on a plain light grey so the
 * blue of its chat stands out (Enrich keeps the Learning Hub's own wash). */
const WASH_CYAN =
  'bg-[linear-gradient(120deg,#E6F6F8_0%,#F1FAFB_45%,#FBFEFE_100%)] dark:bg-[radial-gradient(90%_140%_at_0%_0%,rgba(98,193,204,0.12)_0%,rgba(98,193,204,0)_60%),linear-gradient(180deg,#0E1738_0%,#0B1436_100%)]'
/** Ask Core AI's card: a soft periwinkle fading down to near white; deep navy in dark mode */
const WASH_AI =
  'bg-[linear-gradient(180deg,#E8EEFC_0%,#F0F4FE_55%,#F5F8FF_100%)] dark:bg-[radial-gradient(120%_90%_at_50%_0%,rgba(59,130,246,0.14)_0%,rgba(59,130,246,0)_60%),linear-gradient(180deg,#101A3E_0%,#0B1436_100%)]'

/**
 * The page's button order: Enroll in One Click is the one primary button, Start Learning the one secondary pill, and every
 * other action is this tertiary text link.
 */
const TERTIARY = 'inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-semibold text-primary hover:underline dark:text-blue-300'
/** Visible on the sky, the scene and the brand color alike. */
const bannerFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B1533] dark:focus-visible:outline-white'

/** Reveals a card the first time it scrolls into view. */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Plays while a card is on screen, holds while it's hovered or focused, and stays still for people who prefer less motion. */
function useCardMotion<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const reduce = useReducedMotion()
  const inView = useInView(ref, { margin: '-60px' })
  const [held, setHeld] = useState(false)
  return {
    ref,
    reduce,
    running: inView && !reduce && !held,
    /** On screen with motion allowed, whether or not the pointer is resting on it */
    live: inView && !reduce,
    held,
    hold: { onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) },
  }
}

// ─── Ask Core AI ─────────────────────────────────────────────────────────────
interface ChatTurn {
  q: string
  a: string
}

type ExchangePhase = 'arriving' | 'typing' | 'thinking' | 'answering' | 'reading'
interface Exchange {
  turn: number
  phase: ExchangePhase
  count: number
}

const EXCHANGE_DELAY: Record<ExchangePhase, number> = { arriving: 200, typing: 18, thinking: 380, answering: 32, reading: 1800 }

function nextExchange(e: Exchange, turns: ChatTurn[]): Exchange {
  const { q, a } = turns[e.turn % turns.length]
  if (e.phase === 'arriving') return { ...e, phase: 'typing', count: 0 }
  if (e.phase === 'typing') return e.count < q.length ? { ...e, count: e.count + 1 } : { ...e, phase: 'thinking', count: 0 }
  if (e.phase === 'thinking') return { ...e, phase: 'answering', count: 1 }
  if (e.phase === 'answering') return e.count < a.split(' ').length ? { ...e, count: e.count + 1 } : { ...e, phase: 'reading', count: 0 }
  return { turn: e.turn + 1, phase: 'arriving', count: 0 }
}

/** One question and its answer. The answer's words are all in place from the start and fade in, so nothing reflows as they arrive. */
function ChatMessages({ turn, state, running }: { turn: ChatTurn; state: Exchange; running: boolean }) {
  const reduce = useReducedMotion()
  const { phase, count } = state
  const sent = phase === 'thinking' || phase === 'answering' || phase === 'reading'
  const words = turn.a.split(' ')
  const shown = phase === 'thinking' ? 0 : phase === 'answering' ? count : words.length
  const bubbleIn = reduce ? false : { opacity: 0, y: 8 }

  if (!sent) return null
  return (
    // Earlier exchanges stay above this one and slide up as it grows, like a real chat
    <motion.div layout={reduce ? false : 'position'} transition={{ duration: 0.25, ease }} className="flex flex-col gap-1.5">
      <motion.p
        initial={bubbleIn}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease }}
        className={`max-w-[88%] self-end rounded-[18px] px-3.5 py-2 text-[13px] font-semibold leading-snug ${CHAT_ASK}`}
      >
        {turn.q}
      </motion.p>
      <motion.div
        initial={bubbleIn}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease, delay: reduce ? 0 : 0.12 }}
        className={`flex w-[92%] items-start gap-2 self-start rounded-[18px] px-2.5 py-2 text-left ${CHAT_ANSWER}`}
      >
        <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${CHAT_MARK}`}>
          <AppIcon name="coreAi" size="inline" className="!h-3 !w-3" />
        </span>
        <motion.div
          initial={false}
          animate={{ height: phase === 'thinking' ? 20 : 'auto' }}
          transition={reduce ? { duration: 0 } : { duration: 0.25, ease }}
          className="relative min-w-0 flex-1 overflow-hidden"
        >
          <p className="text-[13px] leading-snug text-slate-700 dark:text-slate-200">
            {words.map((word, i) => (
              <span key={i} className={`transition-opacity duration-200 motion-reduce:transition-none ${i < shown ? 'opacity-100' : 'opacity-0'}`}>
                {word}{i < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
          {phase === 'thinking' && (
            <span className="absolute left-0 top-0 flex h-5 items-center gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-400"
                  animate={running ? { opacity: [0.3, 1, 0.3], y: [0, -2, 0] } : { opacity: 0.5, y: 0 }}
                  transition={running ? { duration: 0.7, repeat: Infinity, delay: i * 0.12 } : { duration: 0.2 }}
                />
              ))}
            </span>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

/** The chat sits in a white window on the card's periwinkle: your questions in soft blue pills with deep blue words,
 * Core AI's answers and the message box in soft grey, each answer led by the blue Core AI mark. */
const CHAT_ASK = 'bg-[#D9E4FD] text-[#1E40AF] dark:bg-[#22346A] dark:text-[#C7D7FF]'
const CHAT_MARK = 'bg-[#2D5BE3] text-white dark:bg-[#3B6CF0]'
const CHAT_ANSWER = 'bg-[#EEF2F7] dark:bg-white/[0.07]'
const CHAT_BOX = 'bg-[#EEF2F7] dark:bg-white/[0.07]'
const CHAT_WINDOW =
  'rounded-[20px] bg-white p-3 ring-1 ring-[#DCE5F8] shadow-[0_14px_30px_-18px_rgba(37,99,235,0.35)] dark:bg-white/[0.04] dark:ring-white/10 dark:shadow-none'

/** Finished exchanges kept above the current one: enough to fill a tall chat window; older ones scroll off the top. */
const HISTORY = 3

function AskCoreAiCard({ turns, onStart }: { turns: ChatTurn[]; onStart: () => void }) {
  const { t } = useTranslation()
  const { ref, live, held, hold } = useCardMotion<HTMLDivElement>()
  // Opens on a conversation already under way, so the window is full from the first look, and the next question starts right away
  const [state, tick] = useReducer((e: Exchange) => nextExchange(e, turns), { turn: HISTORY, phase: 'arriving', count: 0 })
  // Resting the pointer on the card pauses only between answers, never mid-reply, so it can't freeze on the thinking dots
  const running = live && !(held && state.phase === 'reading')

  useEffect(() => {
    if (!running) return
    const id = window.setTimeout(tick, EXCHANGE_DELAY[state.phase])
    return () => window.clearTimeout(id)
  }, [running, state])

  const turn = turns[state.turn % turns.length]
  const typing = state.phase === 'typing' && state.count > 0

  return (
    <div ref={ref} {...hold} className={`group relative flex h-full min-h-[380px] flex-col overflow-hidden rounded-[20px] ${WASH_AI} p-5 xl:min-h-0 text-left ring-1 ring-[#D9E3F8] dark:ring-white/10`}>
      <div className="min-w-0 px-1">
        <h3 className="text-[16px] font-bold leading-tight text-text-primary">{t('core_ai.title')}</h3>
        <p className="mt-1 text-[13px] leading-snug text-slate-600 dark:text-slate-300">{t('pre_dashboard.ask_note')}</p>
      </div>

      {/* The conversation in its own white window, the message box at its foot; only what's said changes */}
      <div className={`pointer-events-none mt-4 flex min-h-[220px] flex-1 flex-col gap-3 xl:min-h-0 ${CHAT_WINDOW}`} aria-hidden>
        {/* Anchored to the bottom like a real chat: new messages push older ones up and out under a soft fade */}
        <div className="relative min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_0,transparent_6px,black_56px)]">
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5">
            {Array.from({ length: HISTORY }, (_, i) => state.turn - HISTORY + i)
              .filter((n) => n >= 0)
              .map((n) => (
                <ChatMessages key={n} turn={turns[n % turns.length]} state={{ turn: n, phase: 'reading', count: 0 }} running={false} />
              ))}
            <ChatMessages key={state.turn} turn={turn} state={state} running={running} />
          </div>
        </div>

        {/* One line tall whatever is typed: a long question scrolls left, as it does in a real box */}
        <div className={`flex h-11 shrink-0 items-center gap-2 rounded-full pl-4 pr-1.5 text-left text-[13px] ${CHAT_BOX}`}>
          {state.phase === 'typing' ? (
            <span className={`flex min-w-0 flex-1 justify-end overflow-hidden ${typing ? 'font-semibold text-text-primary' : 'text-slate-600 dark:text-slate-300'}`}>
              <span className="min-w-full shrink-0 whitespace-nowrap">
                {typing ? turn.q.slice(0, state.count) : t('core_ai.placeholder')}
                {typing && <span className="ml-0.5 inline-block h-3.5 w-px translate-y-0.5 bg-current" />}
              </span>
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">{t('core_ai.placeholder')}</span>
          )}
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 motion-reduce:transition-none ${typing ? 'bg-[#D9E4FD] text-[#1E40AF] dark:bg-[#22346A] dark:text-[#C7D7FF]' : 'bg-slate-400 text-white dark:bg-white/15 dark:text-slate-300'}`}>
            <AppIcon icon={ArrowUp} size="inline" />
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onStart}
        // Secondary: the same white pill as the Learning Hub's Read More, so Enroll stays the page's one solid blue button
        className={`mt-4 inline-flex h-11 items-center gap-1.5 self-start rounded-full bg-white px-4 text-sm font-semibold text-slate-900 shadow-[0_8px_20px_-10px_rgba(11,21,51,0.3)] ring-1 ring-slate-200 transition-colors group-hover:bg-slate-50 dark:bg-slate-900 dark:text-white dark:ring-white/15 dark:group-hover:bg-slate-800 ${stretchedAction}`}
      >
        {t('core_ai.start_chatting')}
        <AppIcon icon={ChevronRight} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </button>
    </div>
  )
}

// ─── Talk to an Advisor ──────────────────────────────────────────────────────
// The advisor shown before enrollment is the same person the enrolled dashboard shows as "Your Advisor" (ADVISOR)

/**
 * A whole card for the advisor, kept sleek: the card's name, Sarah and the button on one line, then her three quick tips
 * side by side under a hairline, numbered rather than iconed.
 */
function AdvisorCard({ cap, onBook }: { cap: number; onBook: () => void }) {
  const { t } = useTranslation()
  const { ref, reduce, running, hold } = useCardMotion<HTMLDivElement>()
  const firstName = ADVISOR.name.split(' ')[0]
  const tips = [t('pre_dashboard.advisor_tip1', { cap }), t('pre_dashboard.advisor_tip2'), t('pre_dashboard.advisor_tip3')]

  return (
    <div ref={ref} {...hold} className="flex h-full flex-col">
      {/* Who: the card's name over Sarah's, her role and years on one line, and the one action at the end */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="relative shrink-0">
          <AdvisorAvatar className="!h-11 !w-11" />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white dark:bg-slate-900" aria-hidden>
            {running && !reduce && <motion.span className="absolute h-3.5 w-3.5 rounded-full bg-emerald-400" animate={{ scale: [1, 1.8], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }} />}
            <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
        </span>
        {/* Keeps room for Sarah's details, so on phones the button drops to its own line instead of squeezing them */}
        <div className="min-w-0 flex-1 basis-[13rem]">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-blue-700 dark:text-blue-300">
            <AppIcon icon={Headset} size="inline" />
            {t('pre_dashboard.advisor_heading')}
          </h3>
          <p className="mt-1 text-[16px] font-bold leading-tight text-slate-900 dark:text-white">{ADVISOR.name}</p>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
            {`${t('postDashboard.advisor_title_role')} · ${t('pre_dashboard.advisor_years', { years: ADVISOR.years })}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onBook}
          // Tertiary: a text link, so the page keeps one primary and one secondary button
          className={`shrink-0 ${TERTIARY} ${stretchedAction}`}
        >
          {t('pre_dashboard.advisor_book')}
          <AppIcon icon={ChevronRight} size="inline" className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </button>
      </div>

      {/* Her quick tips: three short lines side by side, numbered */}
      <div className="mt-4 border-t border-slate-200/70 pt-4 dark:border-white/10">
        <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">{t('pre_dashboard.advisor_tips_title', { name: firstName })}</p>
        <ol className="mt-2.5 grid gap-3 sm:grid-cols-3 sm:gap-5">
          {tips.map((tip, i) => (
            <li key={tip} className="flex items-start gap-2.5 text-[13px] leading-snug text-slate-700 dark:text-slate-300">
              <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold tabular-nums text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20" aria-hidden>
                {i + 1}
              </span>
              {tip}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
export function PreEnrollmentDashboard() {
  const { t, i18n } = useTranslation()
  /** Prototype demo: the participant picked, if any */
  const persona = useDemoPersona()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  // `?customize=1` (from the one-click review) opens the Customize My Plan flow straight away
  const [isModalOpen, setIsModalOpen] = useState(() => searchParams.get('customize') === '1')
  const closeCustomize = () => {
    setIsModalOpen(false)
    if (searchParams.has('customize')) setSearchParams({}, { replace: true })
  }
  const [advisorModalOpen, setAdvisorModalOpen] = useState(false)
  /** Learn More About Enrollment: the plan's video */
  const [videoOpen, setVideoOpen] = useState(false)
  const { ref: heroRef } = useCardMotion<HTMLElement>()
  const { openChat } = useAIStore()
  const { user, loading: authLoading } = useAuth()
  const { profile } = useUser()

  const firstNameRaw = getAuthenticatedFirstName(profile, user)
  const displayFirstName = formatFirstNameForDisplay(firstNameRaw)
  /** Prefer profile/meta/email from getAuthenticatedFirstName; if still generic, use email local-part when session exists. */
  const emailLocal =
    user?.email?.split('@')[0] ?? (profile?.email?.includes('@') ? profile.email.split('@')[0] : undefined)
  const heroPillName =
    displayFirstName !== 'there'
      ? displayFirstName
      : emailLocal
        ? formatFirstNameForDisplay(emailLocal)
        : 'there'
  /** Time-based greeting + first name when session is ready and we have a usable name (see getAuthenticatedFirstName). */
  const heroGreetingName = !authLoading && heroPillName !== 'there' ? heroPillName : null
  const heroGreetingKeys = HERO_TIME_GREETING_KEYS[getLocalDayPeriod()]

  const cap = PLAN_CONFIG.match.capPercent
  const matchRate = PLAN_CONFIG.match.ratePercent
  const chatTurns = [
    { q: t('pre_dashboard.chat_q2'), a: t('pre_dashboard.chat_a2', { rate: matchRate, cap }) },
    { q: t('pre_dashboard.chat_q1'), a: t('pre_dashboard.chat_a1') },
    { q: t('pre_dashboard.chat_q3'), a: t('pre_dashboard.chat_a3') },
    { q: t('pre_dashboard.chat_q4'), a: t('pre_dashboard.chat_a4', { cap }) },
    { q: t('pre_dashboard.chat_q5'), a: t('pre_dashboard.chat_a5') },
  ]

  return (
    <AnimatedPage className="min-h-full">
      <EnrollmentPersonalizationModal
        isOpen={isModalOpen}
        onClose={closeCustomize}
        onComplete={() => navigate('/enrollment/plan')}
        userName={authLoading ? 'there' : heroPillName}
      />

      <div className="bg-surface-page font-sans text-text-primary">
        <div className="w-full flex flex-col gap-10 pb-12 pt-2 lg:gap-8 lg:pb-12 lg:pt-3 xl:gap-6 xl:pb-0 xl:pt-3">
          {/* Banner, after the user's mockup: a glass tile with a beach umbrella and lounger, two stacks of coins and a
              road winding through soft blue hills to the sunrise fills the card. The left side stays white with a faint
              sky wash in the corner (the user's reference), carrying the greeting, headline, Enroll in One Click,
              Customize My Plan and Learn More, and fades into the scene on the right. Below lg the greeting and headline
              come first, then the scene, then the buttons. */}
          <motion.section
            ref={heroRef}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease }}
            aria-labelledby="pre-dashboard-title"
            className="relative isolate flex flex-col overflow-hidden rounded-[24px] bg-[radial-gradient(90%_120%_at_0%_0%,#D9F3FF_0%,rgba(217,243,255,0)_60%),linear-gradient(#FFFFFF,#FFFFFF)] ring-1 ring-slate-200/70 lg:aspect-[1940/584] lg:flex-row lg:items-center dark:bg-[linear-gradient(180deg,#111A36_0%,#0F172F_100%)] dark:ring-[#8FA8F0]/20 lg:dark:bg-[#0F172F]"
          >
            {/* The scene, cut from the user's day and night mockups with their text painted out, the night one lined up on
                the day one so the tile, coins and sun stay put when the theme changes. Both show as drawn, with no wash
                over them: the day scene's soft sky and the night scene's navy sit under the copy, as in the mockups. */}
            <img
              src="/media/banner-beach-day.webp"
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full select-none object-cover object-right lg:block dark:lg:hidden"
            />
            <img
              src="/media/banner-beach-dark.webp"
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full select-none object-cover object-right dark:lg:block"
            />
            {/* 1024 to 1279px only, where the scene reaches the links: a soft wash under the copy keeps it readable. From
                1280px up the copy clears the scene, so both pictures show as drawn */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgba(255,255,255,0.9)_0%,rgba(255,255,255,0.85)_42%,rgba(255,255,255,0)_60%)] lg:block xl:hidden dark:lg:hidden" />
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgba(11,20,48,0.9)_0%,rgba(11,20,48,0.85)_42%,rgba(11,20,48,0)_60%)] dark:lg:block dark:xl:hidden" />

            <div className="relative min-w-0 px-5 py-6 sm:px-10 sm:py-10 lg:max-w-[620px]">
              <div>
              <p className="text-[14px] font-medium text-slate-700 xl:text-[15px] dark:text-[#DAE2F8]">
                {heroGreetingName ? t(heroGreetingKeys.withName, { name: heroGreetingName }) : t(heroGreetingKeys.generic)}
              </p>
              <h1 id="pre-dashboard-title" className="mt-2 max-w-[560px] text-[28px] font-bold leading-tight text-[#0B1533] xl:max-w-none xl:text-[32px] dark:text-white">
                {t('pre_dashboard.title')}
                {' '}
                <span className="text-primary dark:text-[#65BCF9]">{t('pre_dashboard.title_accent')}</span>
              </h1>
              {/* Demo participants who aren't eligible yet, or who opted out, see where they stand */}
              <PersonaNotice persona={persona} className="mt-4 max-w-[560px]" />
              </div>

              {/* Below lg: the tile, coins and sunrise side of the scene between the headline and the buttons, edge to edge,
                  fading in and out of the card's white */}
              <div className="pointer-events-none -mx-5 mt-4 sm:-mx-10 lg:hidden" aria-hidden>
                {['light', 'dark'].map((theme, i) => (
                  <img
                    key={theme}
                    src={i === 0 ? '/media/banner-beach-day.webp' : '/media/banner-beach-dark.webp'}
                    alt=""
                    draggable={false}
                    className={`aspect-[937/577] w-full select-none object-cover object-right [mask-image:linear-gradient(to_bottom,transparent_0%,#000_30%,#000_80%,transparent_100%)] sm:aspect-[11/5] ${i === 0 ? 'block dark:hidden' : 'hidden dark:block'}`}
                  />
                ))}
              </div>

              <div className="mt-4 flex flex-col lg:mt-6 gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
                {/* Primary: one-click enrollment */}
                <button
                  type="button"
                  onClick={() => navigate('/enrollment/quick')}
                  className={`group inline-flex items-center justify-between gap-3 rounded-full bg-primary text-left text-white dark:[background-color:var(--color-primary-hover)] sm:gap-5 sm:whitespace-nowrap shadow-[0_6px_14px_-8px_rgba(37,99,235,0.5)] transition-transform hover:scale-[1.02] active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 ${bannerFocus} min-h-14 py-2 pl-5 pr-2 sm:pl-6 xl:min-h-[58px]`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2.5">
                    <AppIcon icon={Zap} />
                    <span>
                      <span className="block text-sm font-semibold leading-tight xl:text-[15px]">
                        {persona?.status === 'not_eligible' ? t('demo.cta_advance') : persona?.status === 'opted_out' ? t('demo.cta_reenroll') : t('hero.one_click')}
                      </span>
                      <span className="mt-0.5 block text-[12px] font-normal leading-tight text-white/90 xl:text-[13px]">
                        {persona?.status === 'not_eligible' ? t('demo.cta_advance_time', { date: personaDates(persona, i18n.language).eligible }) : t('hero.one_click_time')}
                      </span>
                    </span>
                  </span>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-primary transition-transform group-hover:translate-x-0.5" aria-hidden>
                    <AppIcon icon={ChevronRight} />
                  </span>
                </button>
                {/* Tertiary: guided enrollment, step by step */}
                <button type="button" onClick={() => setIsModalOpen(true)} className={`${TERTIARY} gap-1.5 self-start whitespace-nowrap sm:self-center xl:text-[16px] ${bannerFocus}`}>
                  <AppIcon icon={SlidersHorizontal} />
                  {t('hero.start_enrollment')}
                </button>
              </div>
              {/* Tertiary: a plain link on its own line that plays a short video about the plan */}
              <button type="button" onClick={() => setVideoOpen(true)} className={`group ${TERTIARY} mt-1 gap-1.5 whitespace-nowrap sm:mt-3 xl:text-[16px] ${bannerFocus}`}>
                <AppIcon icon={PlayCircle} />
                {t('hero.learn_enrollment')}
              </button>
            </div>


          </motion.section>

          {/* Why enroll now, ranked: the one-click setup leads, Ask Core AI sits beside it, two quick lessons follow, then an advisor */}
          <section aria-label={t('pre_dashboard.why_title')}>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
              {/* Enrich financial learning: the lead card, opens Enrich in a new tab. Same look and book art as the
                  Learning Hub card on the post-enrollment dashboard, with words for someone who hasn't enrolled yet */}
              <Reveal className={`group relative isolate flex min-h-[180px] overflow-hidden rounded-[20px] ${LIBRARY_CARD_BG} ${LIBRARY_CARD_RING} p-6 text-left xl:min-h-[164px] xl:py-5 md:col-span-2 xl:col-span-3`}>
                {/* Left: what it is and the way in */}
                <div className="relative z-10 flex flex-1 flex-col items-start justify-center sm:max-w-[56%]">
                  <p className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${LIBRARY_LABEL}`}>
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden />
                    {t('dashboard.learningHub')}
                  </p>
                  <h3 className="mt-1.5 text-[18px] font-bold leading-tight text-[#0B1533] dark:text-white">
                    <a
                      href={ENRICH_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('pre_dashboard.library_link_label')}
                      className="after:absolute after:inset-0 after:z-20 after:rounded-[20px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-blue-500"
                    >
                      {t('enrich.subtitle')}
                    </a>
                  </h3>
                  <p className={`mt-1 max-w-[380px] text-[13px] leading-relaxed ${LIBRARY_DESC}`}>{t('pre_dashboard.library_desc')}</p>
                  {/* Secondary: a white pill in light mode, an outline pill on the navy in dark, so it doesn't compete with enrolling */}
                  <span className={`mt-4 inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-slate-900 shadow-[0_8px_20px_-10px_rgba(11,21,51,0.3)] ring-1 ring-slate-200 transition-colors group-hover:bg-slate-50 ${LIBRARY_PILL_DARK}`} aria-hidden>
                    {t('postDashboard.library_cta')}
                    <AppIcon icon={ChevronRight} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </div>

                {/* Right: a glass coin over an open book, blended into the card */}
                <LibraryArt />
              </Reveal>

              {/* Ask Core AI: the second feature, a tall column so the chat is always in view */}
              <Reveal delay={0.06} className="md:col-span-2 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1 xl:col-start-4 xl:row-span-2">
                <AskCoreAiCard turns={chatTurns} onStart={openChat} />
              </Reveal>

              {/* Talk to an advisor: a whole card for one person, her quick tips, and one way to book */}
              <Reveal delay={0.08} className={`group relative isolate overflow-hidden rounded-[20px] ${WASH_CYAN} p-5 text-left ring-1 ring-[#D5ECEF] md:col-span-2 xl:col-span-3 dark:ring-white/10`}>
                <AdvisorCard cap={cap} onBook={() => setAdvisorModalOpen(true)} />
              </Reveal>
            </div>
          </section>
        </div>
      </div>

      {advisorModalOpen && <AdvisorModal onClose={() => setAdvisorModalOpen(false)} />}
      {videoOpen && (
        <PlanVideoModal
          onClose={() => setVideoOpen(false)}
          onEnroll={() => {
            setVideoOpen(false)
            navigate('/enrollment/quick')
          }}
        />
      )}
    </AnimatedPage>
  )
}

export default PreEnrollmentDashboard

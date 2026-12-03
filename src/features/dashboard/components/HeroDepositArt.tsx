import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Check, HandCoins, PiggyBank, TrendingUp, type LucideIcon } from 'lucide-react'
import { PLAN_CONFIG } from '@/features/enrollment/agent/planConfig'

/**
 * The banner's picture: a man at ease with his phone (the EverVest mark on its screen) inside blue and teal rings, beside
 * the three things enrolling sets up today, ticked off one by one on a cascade of pills.
 *
 * PLACEHOLDER ARTWORK: `hero-placeholder-deposit.webp` is a third-party brand illustration (Betterment, via a Mobbin
 * capture) used only to try the look in this prototype. Its own card and the logo on the phone have been painted out.
 * Replace it with licensed or original artwork before release.
 */

const ART = { src: '/media/hero-placeholder-deposit.webp', width: 923, height: 689 }
/** The phone's screen in the picture, in its own pixels */
const SCREEN = { x: 466, y: 298, width: 21, height: 49 }

const ease = [0.22, 1, 0.36, 1] as const

/** The EverVest mark (the logo's blue tile and pinwheel star), drawn on the phone's screen */
function EverVestMark({ x, y, size }: { x: number; y: number; size: number }) {
  const clip = `ev-mark-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <clipPath id={clip}>
          <rect x="1" y="1" width="30" height="30" rx="8" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="1" y="1" width="30" height="30" fill="#1A56FF" />
        <path
          d="M0 0.5 L20.6 9.4 Q21.3 9.7 21.9 9.2 L31.5 0 L22.6 20.6 Q22.3 21.3 22.8 21.9 L32 31.5 L11.4 22.6 Q10.7 22.3 10.1 22.8 L0.5 32 L9.4 11.4 Q9.7 10.7 9.2 10.1 Z"
          fill="#fff"
        />
      </g>
    </svg>
  )
}

export function HeroDepositArt() {
  const { t } = useTranslation()
  const still = !!useReducedMotion()
  const mark = 15

  const pills: { key: string; icon: LucideIcon; tile: string; label: string; place: string }[] = [
    {
      key: 'save',
      icon: PiggyBank,
      tile: 'bg-amber-100 text-amber-700 dark:bg-amber-400/20 dark:text-amber-200',
      label: t('pre_dashboard.art_save', { rate: PLAN_CONFIG.match.capPercent }),
      place: 'left-0 top-[8%]',
    },
    {
      key: 'match',
      icon: HandCoins,
      tile: 'bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-200',
      label: t('pre_dashboard.art_match'),
      place: 'left-[3%] top-[38%]',
    },
    {
      key: 'grow',
      icon: TrendingUp,
      tile: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
      label: t('pre_dashboard.art_auto', { step: PLAN_CONFIG.autoIncrease.default.amount }),
      place: 'left-[6%] top-[68%]',
    },
  ]

  return (
    <div className="relative h-full w-full select-none" aria-hidden>
      {/* Tomorrow: the man at ease in the rings, the EverVest mark on his phone */}
      <div className="absolute inset-y-0 right-0 w-full sm:w-[58%] lg:w-[66%] xl:w-[68%]">
        <motion.svg
          viewBox={`0 0 ${ART.width} ${ART.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
          initial={still ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease }}
        >
          <image href={ART.src} x="0" y="0" width={ART.width} height={ART.height} />
          <EverVestMark x={SCREEN.x + (SCREEN.width - mark) / 2} y={SCREEN.y + 9} size={mark} />
        </motion.svg>
      </div>

      {/* Today: the three things enrolling sets up, each ticked off in turn, joined by a dashed outline, cascading over the
          picture's yellow sun (from small screens up; phones show the picture alone) */}
      <div className="absolute inset-0 hidden sm:left-7 sm:block lg:left-0">
        <motion.div
          className="absolute left-[2.5%] top-[20%] h-[56%] w-[32%] rounded-2xl border-2 border-dashed border-slate-300/90 dark:border-white/15"
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        />
        {pills.map(({ key, icon: Icon, tile, label, place }, i) => (
          <motion.div
            key={key}
            className={`absolute ${place} flex w-[min(250px,48%)] items-center gap-2.5 rounded-xl bg-white py-2 pl-2 pr-2.5 shadow-[0_3px_0_0_rgba(15,23,42,0.14)] ring-1 ring-slate-200/80 dark:bg-[#121B45] dark:shadow-[0_3px_0_0_rgba(0,0,0,0.35)] dark:ring-white/10`}
            initial={still ? false : { opacity: 0, x: -22 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.35 + i * 0.2, ease }}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tile}`}>
              <Icon className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <span className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-slate-800 dark:text-white">{label}</span>
            <motion.span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5DB4BE] text-white dark:bg-[#3E9AA5]"
              initial={still ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.95 + i * 0.22 }}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3.2} />
            </motion.span>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

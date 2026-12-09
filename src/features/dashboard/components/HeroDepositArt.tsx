import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Check, HandCoins, PiggyBank, TrendingUp, type LucideIcon } from 'lucide-react'
import { PLAN_CONFIG } from '@/features/enrollment/agent/planConfig'

/**
 * The banner's picture: your plan as a frosted glass document with a dollar seal, a second sheet behind it and a glass
 * coin leaning on its glass stand, beside the three things enrolling sets up today, ticked off one by one on a cascade
 * of pills. The art is cut from the user's own banner design: the light one keeps its soft reflection on the floor; the
 * dark one is the same glass made solid and trimmed at the stand, since a light floor's glow would shine on navy.
 */

const ART = { light: '/media/hero-plan-doc.webp', dark: '/media/hero-plan-doc-dark.webp', width: 552, height: 532 }

const ease = [0.22, 1, 0.36, 1] as const

export function HeroDepositArt() {
  const { t } = useTranslation()
  const still = !!useReducedMotion()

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

  const img = 'absolute inset-0 h-full w-full object-contain object-center sm:object-right'

  return (
    <div className="relative h-full w-full select-none" aria-hidden>
      {/* Tomorrow: the plan in glass, a coin at its foot */}
      <motion.div
        className="absolute inset-y-0 right-0 w-full sm:inset-y-[4%] sm:right-[4%] sm:w-[52%] lg:w-[46%] xl:w-[48%]"
        initial={still ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease }}
      >
        <img src={ART.light} alt="" width={ART.width} height={ART.height} className={`${img} dark:hidden`} />
        <img src={ART.dark} alt="" width={ART.width} height={ART.height} className={`${img} hidden dark:block`} />
      </motion.div>

      {/* Today: the three things enrolling sets up, each ticked off in turn, joined by a dashed outline (from small
          screens up; phones show the picture alone) */}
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

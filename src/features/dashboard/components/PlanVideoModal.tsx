import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { useDialogA11y } from '@/lib/useDialogA11y'
import { PLAN_CONFIG } from '@/features/enrollment/agent/planConfig'
import { cn } from '@/lib/cn'

/** The plan's explainer video. Swap these for the plan's own video when it's ready; the poster shows until it plays. */
const PLAN_VIDEO = { mp4: '/media/hero-meeting.mp4', webm: '/media/hero-meeting.webm', poster: '/media/hero-meeting-poster.png' }

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900'

/**
 * Learn More About Enrollment: a short video about the plan, with the main points written out underneath
 * (taken from the plan's own rules, so they always match what enrolling sets up).
 */
export function PlanVideoModal({ onClose, onEnroll }: { onClose: () => void; onEnroll: () => void }) {
  const { t } = useTranslation()
  const dialogRef = useDialogA11y<HTMLDivElement>(true, onClose)
  const { match, contribution, autoIncrease, vestingYears } = PLAN_CONFIG

  // The page behind stays still while the window is open
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const points = [
    t('pre_dashboard.video_point_match', { rate: match.ratePercent, cap: match.capPercent }),
    t('pre_dashboard.video_point_save', { min: contribution.min, max: contribution.max }),
    t('pre_dashboard.video_point_auto', { amount: autoIncrease.default.amount, max: autoIncrease.default.max }),
    t('pre_dashboard.video_point_invest'),
    vestingYears === 0 ? t('pre_dashboard.video_point_vest_now') : t('pre_dashboard.video_point_vest', { count: vestingYears }),
  ]

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-video-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 dark:bg-black/70"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] bg-surface-card shadow-2xl ring-1 ring-slate-200/70 dark:ring-white/10">
        <div className="flex shrink-0 items-start justify-between gap-3 px-6 pb-3 pt-5">
          <div className="min-w-0">
            <h2 id="plan-video-title" className="text-[18px] font-bold text-text-primary">{t('pre_dashboard.video_title')}</h2>
            <p className="mt-0.5 text-[13px] text-text-secondary">{t('pre_dashboard.video_sub')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('advisor_modal.close')} className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-slate-100 dark:hover:bg-white/10', FOCUS)}>
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">
          <div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200/70 dark:bg-white/5 dark:ring-white/10">
            <video className="aspect-video w-full bg-white object-contain dark:bg-slate-900" controls autoPlay muted playsInline preload="metadata" poster={PLAN_VIDEO.poster} aria-label={t('pre_dashboard.video_title')}>
              <source src={PLAN_VIDEO.webm} type="video/webm" />
              <source src={PLAN_VIDEO.mp4} type="video/mp4" />
            </video>
          </div>

          <p className="mt-4 text-[14px] font-semibold text-text-primary">{t('pre_dashboard.video_points_title')}</p>
          <ul className="mt-2 space-y-2">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[14px] leading-snug text-slate-700 dark:text-slate-200">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" aria-hidden>
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-slate-200/80 px-6 py-4 dark:border-white/10">
          <button type="button" onClick={onClose} className={cn('inline-flex h-10 items-center rounded-full bg-white px-5 text-[14px] font-semibold text-slate-900 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 dark:bg-white/5 dark:text-white dark:ring-white/15 dark:hover:bg-white/10', FOCUS)}>
            {t('pre_dashboard.video_close')}
          </button>
          <button type="button" onClick={onEnroll} className={cn('inline-flex h-10 items-center rounded-full bg-primary px-5 text-[14px] font-semibold text-white transition-[filter] hover:brightness-110', FOCUS)}>
            {t('hero.one_click')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

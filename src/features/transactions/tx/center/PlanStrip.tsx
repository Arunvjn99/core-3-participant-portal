import { useMemo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { BODY_TEXT, MUTED_TEXT } from '@/features/enrollment/enrollmentUi'
import { activeLoans } from '../../planLoans'
import { txPlan, usd } from '../txData'

/** The figures both banners show: the plan, what is vested, and what is owed on loans */
function useCenterFigures() {
  const loans = useMemo(() => activeLoans(), [])
  const plan = txPlan()
  return {
    loans,
    owed: loans.reduce((s, l) => s + l.balance, 0),
    monthly: loans.reduce((s, l) => s + l.payment, 0),
    plan,
    vestedPct: plan.balance > 0 ? Math.round((plan.vested / plan.balance) * 100) : 0,
  }
}

/** A short stack of three coins, drawn in Lucide's stroke style (Lucide's own Coins icon is two loose coins) */
function CoinStack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v4c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
      <path d="M4 10v4c0 1.66 3.58 3 8 3s8-1.34 8-3v-4" />
      <path d="M4 14v4c0 1.66 3.58 3 8 3s8-1.34 8-3v-4" />
    </svg>
  )
}

/** A rectangle in the picture's own pixels */
type Box = { x: number; y: number; w: number; h: number }

/**
 * A banner picture: the glass and the art on its right, in the picture's own pixels. `stack` is the part with the art
 * alone, for small screens. The picture has its coin painted out and the coin is its own layer, so it can move; the
 * motion lives in index.css (tx-art-in, tx-coin-*, tx-sparkle).
 */
type BannerArt = {
  base: string
  w: number
  h: number
  stack: Box
  coin: Box & { src: string }
  sparkles: { x: number; y: number; r: number; n: number }[]
}

/** Transaction Center: the green coin stack */
const TX_ART: BannerArt = {
  base: '/media/banner-transactions-base.webp',
  w: 1894,
  h: 538,
  stack: { x: 1310, y: 20, w: 540, h: 518 },
  coin: { src: '/media/banner-transactions-coin.webp', x: 1553, y: 45, w: 147, h: 141 },
  sparkles: [
    { x: 1541, y: 66, r: 11, n: 1 },
    { x: 1718, y: 98, r: 8, n: 2 },
    { x: 1688, y: 40, r: 13, n: 3 },
  ],
}

/** Loans and Withdrawals: the coin on top of three white steps, on lavender glass */
const LW_ART: BannerArt = {
  base: '/media/banner-loans-base.webp',
  w: 1898,
  h: 542,
  stack: { x: 1300, y: 40, w: 560, h: 502 },
  coin: { src: '/media/banner-loans-coin.webp', x: 1620, y: 77, w: 160, h: 175 },
  sparkles: [
    { x: 1604, y: 112, r: 11, n: 1 },
    { x: 1792, y: 150, r: 8, n: 2 },
    { x: 1776, y: 84, r: 12, n: 3 },
  ],
}

/** A four-pointed sparkle filling a 24 by 24 box */
const SPARKLE = 'M12 0C13.4 9.1 14.9 10.6 24 12C14.9 13.4 13.4 14.9 12 24C10.6 14.9 9.1 13.4 0 12C9.1 10.6 10.6 9.1 12 0Z'

/** Where a rectangle of the picture sits inside a frame of it, as percentages, so it scales with the frame */
const place = (frame: Box, b: Box): CSSProperties => ({
  left: `${((b.x - frame.x) / frame.w) * 100}%`,
  top: `${((b.y - frame.y) / frame.h) * 100}%`,
  width: `${(b.w / frame.w) * 100}%`,
  height: `${(b.h / frame.h) * 100}%`,
})

/** Dark mode dims the picture and the coin alike */
const DIM = 'dark:brightness-[0.5] dark:contrast-[1.2] dark:saturate-[1.5]'

/**
 * The picture as plain layers in a frame of it: the glass and art, the coin with a shine masked to its face, and the
 * sparkles. Everything is placed in percentages of the frame, and only transform and opacity move, so the motion runs
 * on the graphics card and stays smooth at any size. `wide` frames the picture's right part, twice as wide as it is
 * tall, at the card's full height on its right edge, so the art is never cut off however short the card is; the
 * picture runs on to the left and fades into the card's own colour. `stack` frames the art alone.
 */
function BannerPicture({ art, view, className }: { art: BannerArt; view: 'wide' | 'stack'; className?: string }) {
  const wide = view === 'wide'
  const frame: Box = wide ? { x: art.w - art.h * 2, y: 0, w: art.h * 2, h: art.h } : art.stack
  const fade = wide
    ? `linear-gradient(90deg, transparent ${(frame.x / art.w) * 100}%, #000 ${((frame.x + 300) / art.w) * 100}%)`
    : undefined
  const coinMask = `url(${art.coin.src})`
  return (
    <div aria-hidden className={cn('pointer-events-none select-none', className)}>
      <div className={cn('absolute', wide ? 'right-0 top-0 aspect-[2/1] h-full' : 'inset-0')}>
        <div className="tx-art-in absolute inset-0">
          <img
            src={art.base}
            alt=""
            draggable={false}
            className={cn('absolute max-w-none', DIM)}
            style={{ ...place(frame, { x: 0, y: 0, w: art.w, h: art.h }), maskImage: fade, WebkitMaskImage: fade }}
          />
        </div>
        <div className="tx-coin-settle absolute" style={place(frame, art.coin)}>
          <div className={cn('tx-coin-bob relative h-full w-full', DIM)}>
            <img src={art.coin.src} alt="" draggable={false} className="block h-full w-full max-w-none" />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ maskImage: coinMask, WebkitMaskImage: coinMask, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }}
            >
              <div className="tx-coin-glint absolute inset-0 bg-[linear-gradient(105deg,transparent_38%,rgba(255,255,255,0.8)_50%,transparent_62%)]" />
            </div>
          </div>
        </div>
        {art.sparkles.map((sp) => (
          <svg
            key={sp.n}
            viewBox="0 0 24 24"
            className={`tx-sparkle tx-sparkle-${sp.n} absolute fill-amber-400 dark:fill-amber-200`}
            style={place(frame, { x: sp.x - sp.r, y: sp.y - sp.r, w: sp.r * 2, h: sp.r * 2 })}
          >
            <path d={SPARKLE} />
          </svg>
        ))}
      </div>
    </div>
  )
}

/** Each banner's colours (Tailwind needs them spelled out in full) and its picture */
const THEMES = {
  /** Transaction Center: grey-green glass, deep green ink */
  green: {
    art: TX_ART,
    ink: 'text-[#0F3D2C] dark:text-white',
    icon: 'text-emerald-700 dark:text-emerald-300',
    card: 'bg-[radial-gradient(70%_100%_at_100%_100%,#DCEBD6_0%,rgba(220,235,214,0)_70%),linear-gradient(#F3F5F1,#F3F5F1)] dark:bg-[radial-gradient(70%_100%_at_100%_100%,rgba(34,84,56,0.45)_0%,rgba(34,84,56,0)_70%),linear-gradient(#0C1C1A,#0C1C1A)]',
    darkWash: 'bg-[linear-gradient(90deg,#0C1C1A_0%,rgba(12,28,26,0.95)_52%,rgba(12,28,26,0.55)_68%,rgba(12,28,26,0.15)_86%,rgba(12,28,26,0)_100%)]',
    stackAspect: 'aspect-[540/518]',
    /** How wide the copy runs over the picture before its art */
    copy: 'lg:w-[64%] xl:w-[60%]',
  },
  /** Loans and Withdrawals: lavender glass, deep indigo ink */
  violet: {
    art: LW_ART,
    ink: 'text-[#16134F] dark:text-white',
    icon: 'text-violet-600 dark:text-violet-300',
    card: 'bg-[radial-gradient(70%_100%_at_100%_100%,#E0DDFB_0%,rgba(224,221,251,0)_70%),linear-gradient(#F7F6FD,#F7F6FD)] dark:bg-[radial-gradient(70%_100%_at_100%_100%,rgba(88,80,200,0.35)_0%,rgba(88,80,200,0)_70%),linear-gradient(#0E1236,#0E1236)]',
    darkWash: 'bg-[linear-gradient(90deg,#0E1236_0%,rgba(14,18,54,0.95)_52%,rgba(14,18,54,0.55)_68%,rgba(14,18,54,0.15)_86%,rgba(14,18,54,0)_100%)]',
    stackAspect: 'aspect-[560/502]',
    copy: 'lg:w-[64%]',
  },
} as const

/**
 * The banner at the top of the Transaction Center and of Loans and Withdrawals: the title, the plan and vested
 * balances side by side, and the loan balance on a line of its own (so it isn't read as part of what you have), on
 * glass with the page's picture on the right. From desktop up the whole picture fills the card and the copy sits on
 * its plain left side; below that the picture's art alone sits in the top right corner and the title wraps around it.
 * Flat: a 1px ring and a white inner rim for the glass edge, no drop shadow.
 */
function CenterBanner({ theme, titleId, title, subtitle }: { theme: keyof typeof THEMES; titleId: string; title: string; subtitle: string }) {
  const { t } = useTranslation()
  const { loans, owed, monthly, plan, vestedPct } = useCenterFigures()
  const th = THEMES[theme]
  const items = [
    { label: t('tx.center.plan_balance'), value: usd(plan.balance), sub: plan.name },
    { label: t('tx.center.vested'), value: usd(plan.vested), sub: t('tx.center.vested_sub', { pct: vestedPct }) },
  ]
  const rule = 'border-slate-900/[0.08] dark:border-white/10'

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'relative isolate overflow-hidden rounded-[24px] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.75)] ring-1 ring-slate-200/80 lg:flex lg:items-center dark:shadow-none dark:ring-white/10',
        th.card,
      )}
    >
      {/* Desktop: the picture at the card's height on its right edge */}
      <BannerPicture art={th.art} view="wide" className="absolute inset-0 -z-10 hidden overflow-hidden lg:block" />
      {/* Dark: the card's colour under the copy, fading out before the art */}
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10 hidden dark:lg:block', th.darkWash)} />

      <div className={cn('relative min-w-0 px-5 py-5 sm:px-8 lg:px-10 lg:py-6 xl:px-11', th.copy)}>
        {/* Below desktop: the art alone, floated so the title and the line under it wrap around it */}
        <BannerPicture
          art={th.art}
          view="stack"
          className={cn(
            'relative float-right -mr-2 -mt-2 mb-1 ml-3 w-[104px] [mask-image:radial-gradient(closest-side,#000_62%,transparent_96%)] sm:-mr-3 sm:w-[112px] lg:hidden',
            th.stackAspect,
          )}
        />
        <h1 id={titleId} className={cn('text-[26px] font-bold leading-tight tracking-tight sm:text-[30px]', th.ink)}>
          {title}
        </h1>
        <p className={cn('mt-1 text-pretty text-[15px] leading-snug', BODY_TEXT)}>{subtitle}</p>

        {/* What you have: the plan and what is vested, side by side from tablet up */}
        <dl className={cn('clear-both mt-3.5 grid divide-y border-y py-3.5 sm:grid-cols-2 sm:divide-x sm:divide-y-0', rule, 'divide-slate-900/[0.08] dark:divide-white/10')}>
          {items.map((it) => (
            <div key={it.label} className="min-w-0 py-2 first:pt-0 last:pb-0 sm:px-6 sm:py-0 sm:first:pl-0 sm:last:pr-0 lg:first:pl-1 xl:px-8">
              <dt className={cn('text-[14px] font-semibold', BODY_TEXT)}>{it.label}</dt>
              <dd className={cn('mt-0.5 text-[26px] font-bold leading-tight tracking-tight tabular-nums sm:text-[30px]', th.ink)}>{it.value}</dd>
              <dd className={cn('mt-0.5 text-pretty text-[14px] leading-snug', MUTED_TEXT)}>{it.sub}</dd>
            </div>
          ))}
        </dl>

        {/* What you owe: one line with the coins, the label, the amount and what it costs a month */}
        <dl className="mt-2.5 flex items-center gap-4 lg:pl-1">
          <span aria-hidden className={cn('flex shrink-0 items-center border-r pr-4', rule)}>
            <CoinStack className={cn('h-7 w-7', th.icon)} />
          </span>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <dt className={cn('text-[14px] font-semibold', BODY_TEXT)}>{t('tx.center.loan_balance')}</dt>
            <dd className={cn('text-[24px] font-bold leading-tight tracking-tight tabular-nums sm:text-[28px]', th.ink)}>{usd(owed)}</dd>
            <dd className={cn('text-[14px]', MUTED_TEXT)}>
              {loans.length ? t('tx.center.loan_balance_sub', { count: loans.length, payment: usd(monthly) }) : t('tx.center.no_loans')}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

/** The Transaction Center's banner: grey-green glass and the green coin stack */
export function TransactionBanner() {
  const { t } = useTranslation()
  return <CenterBanner theme="green" titleId="tx-center-title" title={t('tx.center.title')} subtitle={t('tx.center.subtitle')} />
}

/** The Loans and Withdrawals banner: lavender glass and the coin on three white steps */
export function LoansBanner() {
  const { t } = useTranslation()
  return <CenterBanner theme="violet" titleId="lw-title" title={t('tx.center.lw_title')} subtitle={t('tx.center.lw_subtitle')} />
}

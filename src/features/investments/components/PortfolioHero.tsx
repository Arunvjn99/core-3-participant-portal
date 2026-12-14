import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { useTheme } from '@/core/hooks/useTheme'
import { BODY_TEXT, CARD_TONES, HEADING, MUTED_TEXT, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { allPlanHoldings, byAssetClass } from '@/features/portfolio/portfolioData'
import { useAccounts } from '@/features/portfolio/usePlanAccount'

/** The same colours, in the same order, as Asset Class Performance below, so a class wears one colour on the page */
const SLICE_COLORS = ['#16a34a', '#7c3aed', '#d97706', '#0891b2', '#2563eb']
const CLASS_KEY: Record<string, string> = { 'U.S. Equity': 'us_equity', 'Taxable Bond': 'taxable_bond', 'International Equity': 'intl_equity', 'Real Estate': 'real_estate' }

// The pie's drawing: a tilted disc with depth, its slices pulled a little apart
const CX = 180
const CY = 96
const R = 150
const TILT = 0.5
const DEPTH = 26
const GAP = 7
const LIFT = 9
const START = -Math.PI / 2 - 0.45

const pt = (a: number, dy = 0) => `${(CX + R * Math.cos(a)).toFixed(2)},${(CY + R * TILT * Math.sin(a) + dy).toFixed(2)}`
const RY = R * TILT

/** Mixes a hex colour toward white (amount > 0) or black (amount < 0) */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const to = amount > 0 ? 255 : 0
  const k = Math.abs(amount)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k))
  return `rgb(${c.join(',')})`
}

interface Slice {
  name: string
  pct: number
  color: string
  a0: number
  a1: number
}

/** One slice: its visible side walls first, then the top */
function SlicePaths({ s, gid, dark }: { s: Slice; gid: string; dark: boolean }) {
  const { a0, a1, color } = s
  const span = Math.min(a1 - a0, Math.PI * 2 - 0.0001)
  const end = a0 + span
  const walls: { d: string; fill: string }[] = []
  // A cut face shows when it turns toward the viewer
  if (Math.cos(a0) < 0) walls.push({ d: `M${CX},${CY} L${pt(a0)} L${pt(a0, DEPTH)} L${CX},${CY + DEPTH} Z`, fill: shade(color, dark ? -0.45 : -0.2) })
  if (Math.cos(end) > 0) walls.push({ d: `M${CX},${CY} L${pt(end)} L${pt(end, DEPTH)} L${CX},${CY + DEPTH} Z`, fill: shade(color, dark ? -0.45 : -0.2) })
  // The curved rim shows only on the front half of the disc
  for (const k of [0, Math.PI * 2]) {
    const s0 = Math.max(a0, k)
    const s1 = Math.min(end, k + Math.PI)
    if (s1 - s0 > 0.001) walls.push({ d: `M${pt(s0)} A${R},${RY} 0 0 1 ${pt(s1)} L${pt(s1, DEPTH)} A${R},${RY} 0 0 0 ${pt(s0, DEPTH)} Z`, fill: `url(#${gid}-rim)` })
  }
  const large = span > Math.PI ? 1 : 0
  return (
    <>
      {walls.map((w, i) => (
        <path key={i} d={w.d} fill={w.fill} />
      ))}
      <path d={`M${CX},${CY} L${pt(a0)} A${R},${RY} 0 ${large} 1 ${pt(end)} Z`} fill={`url(#${gid}-top)`} stroke={dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.7)'} strokeWidth={1} strokeLinejoin="round" />
    </>
  )
}

/**
 * The top of Your Investments: the title and one line on how the money is spread, a key with each asset class's share,
 * and the mix itself drawn as a tilted pie with its slices pulled apart. Pointing at a slice or its key lifts that slice.
 * The figures come from the same holdings as Asset Class Performance and the Investments table below.
 */
export default function PortfolioHero({ updated, snapshot }: { updated: string; snapshot?: ReactNode }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const dark = useTheme().resolvedMode === 'dark'
  const uid = useId().replace(/:/g, '')
  const election = useElectionsStore((s) => s.investment)
  // Every plan's funds, so the pie is the same money as the Total Balance beside it
  const total = useAccounts().balance
  const [active, setActive] = useState<number | null>(null)

  const { slices, funds } = useMemo(() => {
    const holdings = allPlanHoldings(election)
    const groups = byAssetClass(holdings)
    const total = groups.reduce((sum, g) => sum + g.value, 0) || 1
    // Whole percents that add up to 100
    const raw = groups.map((g) => (g.value / total) * 100)
    const pcts = raw.map(Math.floor)
    let left = 100 - pcts.reduce((a, b) => a + b, 0)
    for (const i of raw.map((_, i) => i).sort((x, y) => (raw[y] % 1) - (raw[x] % 1))) {
      if (left <= 0) break
      pcts[i] += 1
      left -= 1
    }
    const turn = (v: number) => (v / total) * Math.PI * 2
    const out: Slice[] = groups.map((g, i) => {
      const a0 = START + turn(groups.slice(0, i).reduce((sum, x) => sum + x.value, 0))
      return { name: g.assetClass, pct: pcts[i], color: SLICE_COLORS[i % SLICE_COLORS.length], a0, a1: a0 + turn(g.value) }
    })
    return { slices: out, funds: holdings.length }
    // `total` changes when the plans do: a demo participant or a 457(b) they join
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [election, total])

  const label = (name: string) => (CLASS_KEY[name] ? t(`investments.hero.class_${CLASS_KEY[name]}`) : name)
  // Back slices first, so nearer ones are drawn over them
  const order = slices.map((s, i) => ({ s, i })).sort((x, y) => Math.sin((x.s.a0 + x.s.a1) / 2) - Math.sin((y.s.a0 + y.s.a1) / 2))

  return (
    <section aria-labelledby="inv-hero-title" className={cn('relative overflow-hidden rounded-[20px] px-5 py-4 sm:px-7 sm:py-5', CARD_TONES.blue)}>
      {/* Phones: the title, the balance and the line, then the pie, then its key. Wider: all the words on the left,
          centred against the pie on the right */}
      <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        <div className="contents md:col-start-1 md:row-start-1 md:flex md:min-w-0 md:flex-col md:justify-center md:gap-2.5">
          <div className="order-1 min-w-0 md:order-none">
            {/* Sized to stay on one line: phones, and the narrow left column on tablets, get a smaller size */}
            <h1 id="inv-hero-title" className={cn('text-[24px] font-bold leading-tight tracking-tight sm:text-[32px] md:text-[26px] lg:text-[32px]', HEADING)}>
              {t('investments.page_heading')}
            </h1>
            {/* The balance right under the title; its details open in a tooltip */}
            {snapshot && <div className="mt-2">{snapshot}</div>}
            <p className={cn('mt-2.5 max-w-md text-[15px] leading-snug', BODY_TEXT)}>{t('investments.hero.line', { classes: slices.length, funds })}</p>
          </div>

          <div className="order-3 min-w-0 md:order-none">
            {/* The key: each class's share, also what a screen reader reads for the pie. Two columns once the longest
                Spanish name fits in one, so the card stays short */}
            <ul className="grid max-w-lg gap-x-6 min-[1150px]:grid-cols-2">
              {slices.map((s, i) => (
                <li
                  key={s.name}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  className={cn('flex items-center gap-2.5 border-b border-slate-900/[0.07] py-1 transition-opacity motion-reduce:transition-none dark:border-white/10', active !== null && active !== i && 'opacity-60')}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                  <span className={cn('min-w-0 flex-1 truncate text-[14px]', BODY_TEXT)}>{label(s.name)}</span>
                  <span className={cn('text-[14px] font-semibold tabular-nums', HEADING)}>{`${s.pct}%`}</span>
                </li>
              ))}
            </ul>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
              <Link to="/account-summary" className={cn(TEXT_LINK, 'text-[14px]')}>{t('portfolio.view_summary')}</Link>
              <Link to="/fees" className={cn(TEXT_LINK, 'text-[14px]')}>{t('fees.view_report')}</Link>
              <span className={cn('text-[12px]', MUTED_TEXT)}>{updated}</span>
            </div>
          </div>
        </div>

        <div className="order-2 mx-auto w-full max-w-[250px] self-center sm:max-w-[300px] md:order-none md:col-start-2 md:row-start-1 md:max-w-[340px]" aria-hidden>
          <svg viewBox="0 0 360 236" className="h-auto w-full overflow-visible" role="presentation">
            <defs>
              <filter id={`${uid}-blur`} x="-20%" y="-50%" width="140%" height="200%">
                <feGaussianBlur stdDeviation="9" />
              </filter>
              {slices.map((s, i) => (
                <g key={i}>
                  <linearGradient id={`${uid}-${i}-top`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={shade(s.color, dark ? 0.25 : 0.62)} />
                    <stop offset="100%" stopColor={shade(s.color, dark ? -0.05 : 0.22)} />
                  </linearGradient>
                  <linearGradient id={`${uid}-${i}-rim`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={shade(s.color, dark ? -0.2 : 0.05)} />
                    <stop offset="100%" stopColor={shade(s.color, dark ? -0.5 : -0.28)} />
                  </linearGradient>
                </g>
              ))}
            </defs>
            {/* A soft shadow on the ground */}
            <ellipse cx={CX} cy={CY + DEPTH + 14} rx={R * 0.92} ry={RY * 0.75} fill={dark ? 'rgba(0,0,0,0.45)' : 'rgba(30,41,90,0.13)'} filter={`url(#${uid}-blur)`} />
            {order.map(({ s, i }) => {
              const mid = (s.a0 + s.a1) / 2
              const pull = GAP + (active === i ? LIFT : 0)
              return (
                // Outer: the slices settle in one after another; inner: the pointed-at slice lifts out
                <motion.g key={s.name} initial={reduce ? false : { opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}>
                  <motion.g
                    initial={false}
                    animate={{ x: Math.cos(mid) * pull, y: Math.sin(mid) * pull * TILT - (active === i ? 6 : 0) }}
                    transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                  >
                    <SlicePaths s={s} gid={`${uid}-${i}`} dark={dark} />
                  </motion.g>
                </motion.g>
              )
            })}
          </svg>
        </div>

      </div>
    </section>
  )
}

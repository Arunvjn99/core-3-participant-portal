import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { HEADING, PAGE_BANNER, PAGE_BANNER_PAD, PAGE_BANNER_TITLE, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { allPlanHoldings, byAssetClass } from '@/features/portfolio/portfolioData'
import { EYEBROW } from '../invStyles'
import { useAccounts } from '@/features/portfolio/usePlanAccount'

const CLASS_KEY: Record<string, string> = { 'U.S. Equity': 'us_equity', 'Taxable Bond': 'taxable_bond', 'International Equity': 'intl_equity', 'Sector Equity': 'sector_equity' }

/** A box in the picture's own pixels */
type Box = { x: number; y: number; w: number; h: number }
type ArtSlice = 'peach' | 'yellow' | 'blue' | 'pink'

/**
 * A picture of the pie: the ground with the pie painted out, the ground showing between the slices (kept apart so the
 * empty ground is smooth while the slices settle in), and each slice as its own cut-out laid back in place, so the
 * slices can settle in and lift. Each slice carries its own edges and rim, so a lifted slice leaves clean ground, and
 * reaches a little under the slice next to it, so the seam between them is soft when either lifts. Boxes and outlines are in the picture's own pixels. `frames` is the part each layout
 * shows: the right of the picture beside the words, just the pie when stacked.
 */
type PieArt = {
  id: string
  base: string
  w: number
  h: number
  pie: Box
  gaps: Box & { src: string }
  frames: { wide: Box; stack: Box }
  /** The wide frame's width over its height, spelled out for Tailwind */
  wideAspect: string
  slices: Record<ArtSlice, { src: string; box: Box; path: string }>
}

/** Light: glass-topped porcelain slices on a lavender ground */
const LIGHT: PieArt = {
  id: 'light',
  base: '/media/investments-hero-base.webp',
  w: 1916,
  h: 566,
  pie: { x: 1237, y: 79, w: 591, h: 399 },
  gaps: { src: '/media/investments-hero-gaps.webp', x: 1272, y: 88, w: 540, h: 387 },
  frames: { wide: { x: 1060, y: 0, w: 856, h: 566 }, stack: { x: 1222, y: 62, w: 622, h: 430 } },
  wideAspect: 'aspect-[856/566]',
  slices: {
    peach: {
      src: '/media/investments-hero-peach.webp',
      box: { x: 1445, y: 78, w: 352, h: 182 },
      path: 'M1457,90 1458,108 1455,111 1455,143 1451,141 1451,150 1495,198 1530,247 1539,253 1546,254 1575,244 1732,215 1791,199 1789,192 1786,191 1790,187 1790,171 1786,165 1772,152 1736,127 1695,107 1651,94 1566,80 1504,80 1460,86Z',
    },
    yellow: {
      src: '/media/investments-hero-yellow.webp',
      box: { x: 1543, y: 198, w: 288, h: 210 },
      path: 'M1822,350 1827,327 1828,240 1823,220 1817,205 1813,201 1788,204 1637,235 1575,245 1548,256 1561,263 1569,264 1572,267 1569,268 1696,342 1737,362 1743,372 1744,400 1749,404 1750,400 1768,406 1779,404 1806,379Z',
    },
    blue: {
      src: '/media/investments-hero-blue.webp',
      box: { x: 1537, y: 255, w: 209, h: 217 },
      path: 'M1545,262 1545,292 1542,292 1544,345 1551,361 1552,358 1554,360 1558,373 1603,470 1654,460 1679,452 1687,452 1703,445 1712,448 1719,443 1727,443 1738,435 1738,407 1742,408 1742,372 1737,363 1696,343 1589,280 1567,269 1562,271 1552,266 1551,262 1549,264Z',
    },
    pink: {
      src: '/media/investments-hero-pink.webp',
      box: { x: 1236, y: 103, w: 313, h: 374 },
      path: 'M1286,163 1257,194 1242,223 1237,257 1237,323 1244,350 1263,381 1288,406 1287,408 1284,406 1296,418 1323,436 1338,440 1344,444 1357,448 1362,447 1388,457 1419,465 1454,471 1530,475 1544,473 1545,384 1539,258 1494,198 1444,144 1444,147 1442,147 1405,105 1390,107 1352,122 1312,144Z',
    },
  },
}

/**
 * Dark: the user's night version, the slices glowing on a violet ground. Its frames are the light frames carried onto
 * it (lined up on the pie), so the pie stays put when the theme changes; the picture was extended a little above and
 * below to fill them.
 */
const DARK: PieArt = {
  id: 'dark',
  base: '/media/investments-hero-dark-base.webp',
  w: 1936,
  h: 563,
  pie: { x: 1249, y: 78, w: 594, h: 395 },
  gaps: { src: '/media/investments-hero-dark-gaps.webp', x: 1418, y: 91, w: 403, h: 381 },
  frames: { wide: { x: 1076.3, y: 0.3, w: 849.2, h: 561.5 }, stack: { x: 1237, y: 61.8, w: 617, h: 426.6 } },
  wideAspect: 'aspect-[856/566]',
  slices: {
    peach: {
      src: '/media/investments-hero-dark-peach.webp',
      box: { x: 1458, y: 79, w: 351, h: 180 },
      path: 'M1465,90 1465,109 1467,112 1465,114 1464,150 1508,197 1543,246 1552,252 1559,253 1587,243 1743,214 1800,199 1803,195 1800,189 1803,186 1803,170 1782,150 1749,128 1709,108 1649,90 1630,88 1629,86 1624,87 1609,83 1578,80 1516,81Z',
    },
    yellow: {
      src: '/media/investments-hero-dark-yellow.webp',
      box: { x: 1557, y: 192, w: 285, h: 215 },
      path: 'M1835,344 1838,330 1840,282 1839,236 1833,213 1823,195 1810,197 1810,200 1804,203 1649,234 1587,244 1561,255 1707,340 1748,360 1754,370 1755,398 1760,402 1761,397 1781,405 1787,404 1794,399 1821,372Z',
    },
    blue: {
      src: '/media/investments-hero-dark-blue.webp',
      box: { x: 1550, y: 254, w: 207, h: 213 },
      path: 'M1555,255 1557,340 1561,341 1617,464 1622,466 1643,461 1667,461 1689,455 1708,453 1724,447 1744,431 1744,427 1749,422 1749,405 1753,406 1753,370 1748,361 1707,341 1601,278Z',
    },
    pink: {
      src: '/media/investments-hero-dark-pink.webp',
      box: { x: 1250, y: 105, w: 310, h: 367 },
      path: 'M1302,160 1280,181 1268,198 1258,218 1253,237 1252,293 1254,334 1266,363 1277,378 1302,403 1336,427 1400,453 1474,468 1514,471 1554,470 1556,467 1556,383 1554,358 1556,334 1552,257 1507,197 1457,144 1456,150 1417,108 1400,111 1348,131Z',
    },
  },
}

/** Back to front, the order they are laid down. `out` points from the hub to the slice, for the lift */
const OUT: Record<ArtSlice, [number, number]> = { peach: [0.55, -0.84], yellow: [0.99, 0.14], blue: [0.64, 0.77], pink: [-0.96, 0.27] }
const PAINT_ORDER = Object.keys(OUT) as ArtSlice[]

/** Which slice of the picture stands for each class, and the key's dot in that slice's colour */
const SLICE_OF: Record<string, ArtSlice> = { 'U.S. Equity': 'pink', 'Taxable Bond': 'yellow', 'International Equity': 'peach', 'Sector Equity': 'blue' }
const DOT: Record<ArtSlice, string> = { pink: '#FD7D89', yellow: '#FDB229', peach: '#FB9E66', blue: '#81BDFD' }
/** For a class the picture has no slice for */
const SPARE_DOTS = ['#A978F9', '#94A3B8']

/** A box's place inside a frame, as percentages, so the layers scale with the frame */
const place = (f: Box, b: Box): CSSProperties => ({
  left: `${((b.x - f.x) / f.w) * 100}%`,
  top: `${((b.y - f.y) / f.h) * 100}%`,
  width: `${(b.w / f.w) * 100}%`,
  height: `${(b.h / f.h) * 100}%`,
})

/**
 * The pie. `wide` sits behind the right of the card; `stack` floats small beside the balance on phones and tablets.
 * The slices settle in one after another; pointing at one, or at its row in the key, lifts it out a little.
 */
function HeroPie({
  art,
  view,
  active,
  onPoint,
  className,
}: {
  art: PieArt
  view: 'wide' | 'stack'
  active: ArtSlice | null
  onPoint: (s: ArtSlice | null) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const f = art.frames[view]
  const pie = place(f, art.pie)
  const blur = `inv-pie-soft-${view}-${art.id}`
  return (
    <div className={cn('pointer-events-none', className)} aria-hidden>
      {/* Beside the words: the picture's ground, its left edge faded into the card, and the ground between the slices,
          which comes in with them */}
      {view === 'wide' && (
        <>
          <img
            src={art.base}
            alt=""
            draggable={false}
            decoding="async"
            className="inv-art-fade absolute max-w-none select-none"
            style={place(f, { x: 0, y: 0, w: art.w, h: art.h })}
          />
          <motion.img
            src={art.gaps.src}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute max-w-none select-none"
            style={place(f, art.gaps)}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
          />
        </>
      )}
      {/* Stacked, the slices stand on the card itself: a glow behind them and a shadow under them */}
      <div className={cn('absolute', view === 'wide' && 'hidden')} style={pie}>
        <div className="absolute -inset-[16%] rounded-full bg-[radial-gradient(closest-side,rgba(255,236,246,0.95),rgba(255,236,246,0))] dark:bg-[radial-gradient(closest-side,rgba(139,92,246,0.30),rgba(139,92,246,0))]" />
        <div className="absolute inset-x-[6%] bottom-[-4%] h-[26%] rounded-[50%] bg-[#6D5BD0]/20 blur-xl dark:bg-slate-950/60" />
      </div>

      {/* The lifted slice's shadow stays on the ground */}
      <svg viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`} className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <filter id={blur} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>
        {PAINT_ORDER.map((s) => (
          <path
            key={s}
            d={art.slices[s].path}
            transform="translate(0 10)"
            filter={`url(#${blur})`}
            className={cn('fill-[#4C3D96] transition-opacity duration-300 motion-reduce:transition-none dark:fill-black', active === s ? 'opacity-25 dark:opacity-60' : 'opacity-0')}
          />
        ))}
      </svg>

      {PAINT_ORDER.map((s, i) => {
        const { box, src } = art.slices[s]
        const out = OUT[s]
        const up = active === s
        return (
          // Outer: the slices settle in one after another; inner: the pointed-at slice lifts out from the hub
          <motion.div
            key={s}
            className="absolute"
            style={place(f, box)}
            initial={reduce ? false : { opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 + 0.09 * i, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.img
              src={src}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full max-w-none select-none"
              initial={false}
              animate={{ x: up ? out[0] * 6 : 0, y: up ? out[1] * 4 - 8 : 0 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
            />
          </motion.div>
        )
      })}

      {/* Where the pointer finds each slice: its outline where it rests, so a lifted slice doesn't flicker */}
      <svg viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`} className="absolute inset-0 h-full w-full">
        {PAINT_ORDER.map((s) => (
          <path key={s} d={art.slices[s].path} fill="transparent" className="pointer-events-auto" onMouseEnter={() => onPoint(s)} onMouseLeave={() => onPoint(null)} />
        ))}
      </svg>
    </div>
  )
}

/**
 * The top of Your Investments: the title, the Total Balance and one line on how the money is spread, a key with each
 * asset class's share, and the mix as glass slices on porcelain. Pointing at a slice or its key row lifts that slice.
 * The figures come from the same holdings as Asset Class Performance and the Investments table below; the picture is
 * an illustration, and the key carries the real shares.
 */
export default function PortfolioHero({ snapshot }: { snapshot?: ReactNode }) {
  const { t } = useTranslation()
  const election = useElectionsStore((s) => s.investment)
  // Every plan's funds, so the shares are the same money as the Total Balance beside them
  const total = useAccounts().balance
  const [active, setActive] = useState<ArtSlice | null>(null)

  const { rows, funds } = useMemo(() => {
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
    let spare = 0
    const out = groups.map((g, i) => {
      const slice = SLICE_OF[g.assetClass] ?? null
      return { name: g.assetClass, pct: pcts[i], slice, dot: slice ? DOT[slice] : SPARE_DOTS[spare++ % SPARE_DOTS.length] }
    })
    return { rows: out, funds: holdings.length }
    // `total` changes when the plans do: a demo participant or a 457(b) they join
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [election, total])

  const label = (name: string) => (CLASS_KEY[name] ? t(`investments.hero.class_${CLASS_KEY[name]}`) : name)
  const activeRow = active ? rows.findIndex((r) => r.slice === active) : -1
  const perColumn = Math.ceil(rows.length / 2)

  return (
    <section
      aria-labelledby="inv-hero-title"
      className={cn(
        PAGE_BANNER,
        'bg-[linear-gradient(180deg,#EAEEFD_0%,#F3F4FD_50%,#EEF0FD_100%)] dark:bg-[linear-gradient(90deg,#131730_0%,#1D1B3A_65%)] dark:ring-[#8B80E0]/25',
      )}
    >
      {/* From desktop up: the right of the picture at the card's full height, the night version in dark mode */}
      <HeroPie art={LIGHT} view="wide" active={active} onPoint={setActive} className={cn('absolute inset-y-0 right-0 hidden h-full lg:block dark:lg:hidden', LIGHT.wideAspect)} />
      <HeroPie art={DARK} view="wide" active={active} onPoint={setActive} className={cn('absolute inset-y-0 right-0 hidden h-full dark:lg:block', DARK.wideAspect)} />

      <div className={cn('relative min-w-0', PAGE_BANNER_PAD, 'lg:max-w-[560px] lg:pr-0 xl:max-w-[720px]')}>
        <h1 id="inv-hero-title" className={cn(PAGE_BANNER_TITLE, HEADING)}>
          {t('investments.page_heading')}
        </h1>
        {/* Below desktop: the pie, small, floated so the balance and the line wrap around it */}
        {[LIGHT, DARK].map((art) => (
          <HeroPie
            key={art.id}
            art={art}
            view="stack"
            active={active}
            onPoint={setActive}
            className={cn(
              'relative float-right -mr-1 mb-1 ml-3 mt-1 aspect-[622/430] w-[118px] sm:w-[150px] lg:hidden',
              art === LIGHT ? 'dark:hidden' : 'hidden dark:block dark:lg:hidden',
            )}
          />
        ))}
        {/* The balance right under the title; its details open in a tooltip */}
        {snapshot && <div className="mt-3">{snapshot}</div>}

        {/* The mix: a small label with its counts, then the key */}
        <p className={cn(EYEBROW, 'clear-both mt-5 flex-wrap gap-x-2')}>
          {t('investments.hero.mix_title')}
          <span className="font-medium normal-case tracking-normal text-slate-600 dark:text-[#A9ACCB]">
            {`${t('investments.hero.mix_classes', { count: rows.length })} · ${t('investments.hero.mix_funds', { count: funds })}`}
          </span>
        </p>

        {/* The key: each class's share, also what a screen reader reads for the pie. From 1180px two columns read down,
            with a rule between them */}
        <div className="relative clear-both mt-1.5 sm:max-w-[540px]">
          <ul
            className="grid sm:grid-flow-col sm:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)] sm:gap-x-[38px] sm:[grid-template-rows:repeat(var(--rows),auto)]"
            style={{ '--rows': perColumn } as CSSProperties}
          >
            {rows.map((r, i) => (
              <li
                key={r.name}
                onMouseEnter={() => setActive(r.slice)}
                onMouseLeave={() => setActive(null)}
                className={cn(
                  'flex items-center gap-2.5 border-b border-[#DCDDF0] py-[3px] transition-opacity motion-reduce:transition-none dark:border-white/10',
                  activeRow >= 0 && activeRow !== i && 'opacity-55',
                )}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.dot }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[14px] text-slate-700 dark:text-[#D3D6EC]">{label(r.name)}</span>
                <span className={cn('text-[14px] font-semibold tabular-nums', HEADING)}>{`${r.pct}%`}</span>
              </li>
            ))}
          </ul>
          {rows.length > 1 && <span className="absolute inset-y-1 left-[calc((100%_-_38px)/2.18_+_19px)] hidden w-px bg-[#DCDDF0] sm:block dark:bg-white/15" aria-hidden />}
        </div>

        {/* The links and when the figures are from, with a rule between the ones that share a line. Each item carries
            its rule on its left, and the row is shifted left and clipped, so the rule of an item that starts a line is
            cut off rather than left hanging */}
        <div className="-mx-1 mt-3 overflow-hidden px-1 py-0.5">
          <div className="-ml-[17px] flex flex-wrap items-center gap-y-1.5">
            {[
              <Link key="summary" to="/account-summary" className={cn(TEXT_LINK, 'text-[14px]')}>{t('portfolio.view_summary')}</Link>,
            ].map((item) => (
              <span key={item.key} className="relative flex items-center pl-[17px] pr-4 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-px before:-translate-y-1/2 before:bg-[#DCDDF0] dark:before:bg-white/15">
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

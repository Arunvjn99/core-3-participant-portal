import { motion, useReducedMotion } from 'framer-motion'

const ease = [0.22, 1, 0.36, 1] as const

/**
 * The pre-enrollment banner's picture, cut from the user's own banner mockup: a glass compass at sunrise on a large
 * tile, with a road winding up to a flag and blocks rising in steps on two smaller tiles beside it. Finding the way,
 * the goal ahead and savings that grow.
 * The tiles keep the mockup's proportions (942 × 433 overall), so each one's rounded corners are given as a share of
 * its own width and height and stay true at any size. A thin white rim and a soft blue glow give the frosted glass
 * look; dark mode dims the pictures a little so they sit on the navy banner. They fade up one after another, once;
 * people who prefer less motion see them in place.
 */
const TILES = [
  { src: '/media/banner-compass.webp', box: { left: '0%', top: '0%', width: '57.75%', height: '100%' }, radius: '8.5% / 10.6%' },
  { src: '/media/banner-road.webp', box: { left: '60.4%', top: '0%', width: '39.6%', height: '47.35%' }, radius: '11% / 20%' },
  { src: '/media/banner-steps.webp', box: { left: '60.4%', top: '51.27%', width: '39.6%', height: '48.73%' }, radius: '11% / 19.5%' },
] as const

export function HeroCompassArt() {
  const reduce = useReducedMotion()
  return (
    <div className="relative aspect-[942/433] w-full" aria-hidden>
      {TILES.map((tile, i) => (
        <motion.div
          key={tile.src}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 + i * 0.12, ease }}
          className="absolute overflow-hidden bg-[#DCE6FD] shadow-[0_18px_40px_-22px_rgba(37,99,235,0.55)] ring-[1.5px] ring-white/90 dark:bg-[#1B2A55] dark:shadow-[0_18px_40px_-22px_rgba(0,0,0,0.7)] dark:ring-white/20"
          style={{ ...tile.box, borderRadius: tile.radius }}
        >
          <img src={tile.src} alt="" draggable={false} className="h-full w-full select-none object-cover dark:brightness-[0.82] dark:saturate-[0.9]" />
        </motion.div>
      ))}
    </div>
  )
}

/** Sized by the card's height (about 2:1) so the whole scene, sparkle marks to the pedestal's top, always fits; capped
 *  at 55% of the card's width so the coin stays clear of the text on narrower cards */
const ART = 'absolute inset-y-0 -right-[3%] aspect-[2.05] h-full w-auto max-w-[55%] origin-right object-cover object-[center_29%] transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none'
/** The image's own left edge fades into the card, so it blends wherever it lands and can never show a seam */
const FADE = { WebkitMaskImage: 'linear-gradient(to right, transparent, #000 32%)', maskImage: 'linear-gradient(to right, transparent, #000 32%)' }

/** Card background the coin art is made to sit on: a periwinkle wash in light mode, deep navy in dark */
export const LEARNING_CARD_BG =
  'bg-[radial-gradient(150%_175%_at_100%_35%,#D4DFFB_0%,#E8EDFC_52%,#F8F9FE_100%)] dark:bg-[radial-gradient(150%_175%_at_100%_35%,#1A2250_0%,#121A3C_54%,#0B1436_100%)]'

/**
 * The Enrich card's financial-learning coin scene (the pre-enrollment dashboard), on the right of the card. Dark mode shows
 * the same scene made for night (navy walls, lit cube faces and pedestal, a glass coin) rather than the daytime
 * render dimmed. The card needs `relative isolate overflow-hidden group` and LEARNING_CARD_BG, with its text above
 * this (z-10) and kept to about the left half.
 */
export function LearningHubArt() {
  return (
    <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden>
      <img src="/media/learning-hub-coin.webp" alt="" width={1000} height={667} className={`${ART} dark:hidden`} style={FADE} />
      <img src="/media/learning-hub-coin-dark.webp" alt="" width={1000} height={667} className={`${ART} hidden dark:block`} style={FADE} />
    </div>
  )
}

/** The Learning Hub card's book scene keeps its own proportions; capped so the book stays clear of the text */
const LIBRARY_ART =
  'absolute inset-y-0 right-0 aspect-[1.77] h-full w-auto max-w-[60%] origin-right object-cover object-right transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none'
/** A shorter fade than the coin's, so the yellow sun behind the book stays whole */
const LIBRARY_FADE = { WebkitMaskImage: 'linear-gradient(to right, transparent, #000 24%)', maskImage: 'linear-gradient(to right, transparent, #000 24%)' }

/** Card background the book art is made to sit on: the art's own pale blue in light mode, the coin card's navy in dark */
export const LIBRARY_CARD_BG =
  'bg-[linear-gradient(100deg,#ECF5FD_0%,#E5F0FE_55%,#E6EFFE_100%)] dark:bg-[radial-gradient(150%_175%_at_100%_35%,#1A2250_0%,#121A3C_54%,#0B1436_100%)]'

/**
 * The Learning Hub card's scene on the post-enrollment dashboard: a glass coin over an open book. There is no night
 * render of it yet, so dark mode keeps the Enrich card's night coin. The card needs `relative isolate overflow-hidden
 * group` and LIBRARY_CARD_BG, with its text above this (z-10) and kept to about the left half.
 */
export function LibraryArt() {
  return (
    <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden>
      <img src="/media/learning-hub-library.webp" alt="" width={844} height={476} className={`${LIBRARY_ART} dark:hidden`} style={LIBRARY_FADE} />
      <img src="/media/learning-hub-coin-dark.webp" alt="" width={1000} height={667} className={`${ART} hidden dark:block`} style={FADE} />
    </div>
  )
}

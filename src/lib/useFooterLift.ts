import { useEffect, useState } from 'react'

/** The floating Ask CORE AI button: its height and the gap the layer keeps above the lift */
const PILL_HEIGHT = 48
const PILL_GAP = 12

/**
 * How far the page footer has scrolled into view from the bottom of the window, in px.
 * Floating buttons add this to their bottom offset so they rise above the footer instead of sitting on it. When the end
 * of the page is in view, the lift centres the button in the space between the last content and the footer, so it never
 * hugs the footer with empty space above it.
 */
export function useFooterLift(): number {
  const [lift, setLift] = useState(0)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const footers = document.getElementsByTagName('footer')
      const footer = footers[footers.length - 1]
      let next = 0
      if (footer) {
        const footerTop = footer.getBoundingClientRect().top
        next = Math.max(0, window.innerHeight - footerTop)
        const contentEnd = document.getElementById('main-content')?.lastElementChild?.getBoundingClientRect().bottom
        if (next > 0 && contentEnd !== undefined && footerTop - contentEnd >= PILL_HEIGHT + 2 * PILL_GAP) {
          const centred = window.innerHeight - (contentEnd + footerTop) / 2 - PILL_HEIGHT / 2 - PILL_GAP
          next = Math.max(next, centred)
        }
      }
      next = Math.round(next)
      setLift((prev) => (prev === next ? prev : next))
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure)
    }
    measure()
    // Capture so scrolling inside any container (not just the window) is noticed
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      observer.disconnect()
    }
  }, [])

  return lift
}

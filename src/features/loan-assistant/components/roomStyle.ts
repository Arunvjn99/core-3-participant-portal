import { useCallback, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { cn } from '@/lib/cn'
import type { Agent } from './AssistantOrb'

/** The shared room's colors and helpers, by assistant (see room.tsx) */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const TONE = {
  loan: {
    room: 'bg-[linear-gradient(180deg,#FDFDFF_0%,#F8FAFF_100%)]',
    lights: [
      'bg-[radial-gradient(closest-side,rgba(147,197,253,0.08),rgba(147,197,253,0))] dark:bg-[radial-gradient(closest-side,rgba(96,165,250,0.045),rgba(96,165,250,0))]',
      'bg-[radial-gradient(closest-side,rgba(147,197,253,0.1),rgba(147,197,253,0))] dark:bg-[radial-gradient(closest-side,rgba(96,165,250,0.04),rgba(96,165,250,0))]',
      'bg-[radial-gradient(closest-side,rgba(186,230,253,0.06),rgba(186,230,253,0))] dark:bg-[radial-gradient(closest-side,rgba(56,189,248,0.025),rgba(56,189,248,0))]',
      'bg-[radial-gradient(48%_62%_at_50%_100%,#FFFFFF_0%,#FFFFFF_16%,rgba(147,197,253,0.11)_42%,rgba(219,234,254,0)_78%)] dark:bg-[radial-gradient(48%_62%_at_50%_100%,rgba(96,165,250,0.05)_0%,rgba(96,165,250,0.02)_45%,rgba(96,165,250,0)_78%)]',
    ],
    card: 'bg-[radial-gradient(60%_70%_at_100%_0%,rgba(219,234,254,0.24)_0%,rgba(219,234,254,0)_70%),radial-gradient(55%_60%_at_0%_100%,rgba(191,219,254,0.2)_0%,rgba(191,219,254,0)_70%),radial-gradient(40%_50%_at_90%_95%,rgba(224,242,254,0.2)_0%,rgba(224,242,254,0)_70%)] dark:bg-[radial-gradient(60%_70%_at_100%_0%,rgba(96,165,250,0.045)_0%,rgba(96,165,250,0)_70%),radial-gradient(55%_60%_at_0%_100%,rgba(96,165,250,0.03)_0%,rgba(96,165,250,0)_70%)]',
    eyebrow: 'text-blue-700 dark:text-blue-300',
    word: 'bg-[linear-gradient(90deg,#1d4ed8,#2563eb,#0369a1)] dark:bg-[linear-gradient(90deg,#60a5fa,#93c5fd,#7dd3fc)]',
    icon: 'text-blue-600 dark:text-blue-300',
    ring: 'ring-blue-200/50 hover:ring-blue-300',
    send: 'bg-[linear-gradient(135deg,#3B82F6,#2563EB)]',
  },
  withdrawal: {
    room: 'bg-[linear-gradient(180deg,#FCFDFF_0%,#F7FAFF_100%)]',
    lights: [
      'bg-[radial-gradient(closest-side,rgba(153,246,228,0.05),rgba(153,246,228,0))] dark:bg-[radial-gradient(closest-side,rgba(45,212,191,0.025),rgba(45,212,191,0))]',
      'bg-[radial-gradient(closest-side,rgba(147,197,253,0.1),rgba(147,197,253,0))] dark:bg-[radial-gradient(closest-side,rgba(96,165,250,0.04),rgba(96,165,250,0))]',
      'bg-[radial-gradient(closest-side,rgba(186,230,253,0.08),rgba(186,230,253,0))] dark:bg-[radial-gradient(closest-side,rgba(56,189,248,0.03),rgba(56,189,248,0))]',
      'bg-[radial-gradient(48%_62%_at_50%_100%,#FFFFFF_0%,#FFFFFF_16%,rgba(165,216,255,0.11)_42%,rgba(219,234,254,0)_78%)] dark:bg-[radial-gradient(48%_62%_at_50%_100%,rgba(56,189,248,0.045)_0%,rgba(56,189,248,0.018)_45%,rgba(56,189,248,0)_78%)]',
    ],
    card: 'bg-[radial-gradient(60%_70%_at_100%_0%,rgba(224,242,254,0.26)_0%,rgba(224,242,254,0)_70%),radial-gradient(55%_60%_at_0%_100%,rgba(191,219,254,0.2)_0%,rgba(191,219,254,0)_70%),radial-gradient(40%_50%_at_90%_95%,rgba(204,251,241,0.12)_0%,rgba(204,251,241,0)_70%)] dark:bg-[radial-gradient(60%_70%_at_100%_0%,rgba(56,189,248,0.04)_0%,rgba(56,189,248,0)_70%),radial-gradient(55%_60%_at_0%_100%,rgba(96,165,250,0.03)_0%,rgba(96,165,250,0)_70%)]',
    eyebrow: 'text-teal-700 dark:text-teal-300',
    word: 'bg-[linear-gradient(90deg,#0f766e,#0e7490,#1d4ed8)] dark:bg-[linear-gradient(90deg,#5eead4,#67e8f9,#93c5fd)]',
    icon: 'text-cyan-700 dark:text-cyan-300',
    ring: 'ring-sky-200/60 hover:ring-sky-300',
    send: 'bg-[linear-gradient(135deg,#0891B2,#2563EB)]',
  },
} as const

/** The room's own classes, for the full-screen dialog that holds it */
export const roomClass = (agent: Agent) =>
  cn('fixed inset-0 z-[60] isolate flex flex-col overflow-hidden text-foreground dark:bg-background dark:bg-none', TONE[agent].room)

/** The glass header bar's classes */
export const ROOM_HEADER = 'relative z-30 shrink-0 border-b border-white/70 bg-white/60 backdrop-blur-xl dark:border-white/10 dark:bg-card/70'

/**
 * Esc closes; Tab stays inside the room. The title counts as the start, since it takes focus when nothing else can.
 */
export function useRoomKeys(root: RefObject<HTMLElement | null>, titleId: string, onEscape: () => void) {
  return useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        return onEscape()
      }
      if (e.key !== 'Tab' || !root.current) return
      const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const title = root.current.querySelector(`#${CSS.escape(titleId)}`)
      if (e.shiftKey && (document.activeElement === first || document.activeElement === title)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    },
    [root, titleId, onEscape],
  )
}

/** The frosted bubble the assistant speaks in */
export const GLASS_BUBBLE = 'border-white/90 bg-white/75 backdrop-blur dark:border-white/10 dark:bg-white/[0.05]'

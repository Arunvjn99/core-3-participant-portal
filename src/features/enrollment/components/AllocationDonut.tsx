/** Pre-tax / Roth / after-tax split as a ring, drawn in the same colors as the sliders beside it. */
export function AllocationDonut({
  segments,
  centerValue,
  centerLabel,
  ariaLabel,
  small = false,
}: {
  segments: { value: number; color: string }[]
  centerValue: string
  centerLabel: string
  ariaLabel: string
  /** A smaller ring for tight panels */
  small?: boolean
}) {
  // Where each segment starts round the ring: the sum of the segments before it
  const starts = segments.map((_, i) => segments.slice(0, i).reduce((sum, seg) => sum + Math.max(0, seg.value), 0))
  return (
    <div className={small ? 'relative h-[72px] w-[72px] shrink-0' : 'relative h-24 w-24 shrink-0'} role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--slider-track)" strokeWidth="5" />
        {segments.map(({ value, color }, i) => {
          if (value <= 0) return null
          const offset = -starts[i]
          return (
            <circle
              key={i}
              cx="21"
              cy="21"
              r="15.915"
              fill="none"
              stroke={color}
              strokeWidth="5"
              strokeDasharray={`${value} ${100 - value}`}
              strokeDashoffset={offset}
              className="transition-[stroke-dasharray,stroke-dashoffset] duration-300 motion-reduce:transition-none"
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span className={small ? 'text-[14px] font-extrabold leading-none text-[#0B1533] dark:text-white' : 'text-base font-extrabold leading-none text-[#0B1533] dark:text-white'}>{centerValue}</span>
        <span className={small ? 'mt-0.5 text-[9px] font-medium text-slate-500 dark:text-slate-400' : 'mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400'}>{centerLabel}</span>
      </div>
    </div>
  )
}

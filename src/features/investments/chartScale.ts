/**
 * Round tick values that always include 0, the start of the period. A small dip below 0 gets just enough room to show,
 * not a whole empty band down to the next round number. Shared by the page's line charts.
 */
export function niceScale(values: number[]) {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const raw = (hi - lo) / 4 || 1
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const max = Math.ceil(hi / step) * step
  const min = lo < 0 ? Math.max(Math.floor(lo / step) * step, lo - (max - lo) * 0.05) : 0
  const ticks: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { domain: [min, max] as [number, number], ticks }
}

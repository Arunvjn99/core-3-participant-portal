import { PLAN_DEFAULT_ALLOCATION, type AutoIncrease, type InvestMode, type RiskStyle, type Unit } from '@/features/plan/electionsData'
import { fundCatalog, recommendedFunds, type RiskKey } from '../../investmentCatalog'

/** The participant's elections as one object, so editors can work on a copy and apply it in one go. */
export type Row = { ticker: string; pct: number }
export type SourceKey = 'preTax' | 'roth' | 'afterTax'
export const SOURCE_KEYS: SourceKey[] = ['preTax', 'roth', 'afterTax']

export interface Election {
  unit: Unit
  preTax: number
  roth: number
  /** After-tax savings: not matched, and auto-increase doesn't raise them */
  afterTax: number
  auto: AutoIncrease
  mode: InvestMode
  risk: RiskKey
  /** The risk questionnaire's answer, once taken: the risk level can be changed only after it */
  riskStyle?: RiskStyle
  /** Custom Mix: each contribution source is invested in its own funds */
  ownRows: Record<SourceKey, Row[]>
  autoRebalance: boolean
  sdb: boolean
}

export const RISKS: RiskKey[] = ['conservative', 'balanced', 'growth', 'aggressive']
export const AUTO_AMOUNTS = [1, 2, 3]
export const AUTO_CAPS = [10, 12, 15]

/** One distinct colour per fund position, so allocations stay readable however many funds there are. */
/**
 * Fund colours, in a fixed order (a fund keeps its colour wherever it appears). The first five pass the colour-blind
 * separation and normal-vision checks next to each other; dark mode uses deeper steps of the same hues so they sit in
 * the readable band on the dark surface. Light-mode teal, amber and sky are faint on white, so a fund is always named
 * beside its colour (legend rows or a table), never shown by colour alone.
 */
export const FUND_COLORS = ['#2563eb', '#14b8a6', '#6366f1', '#f59e0b', '#0ea5e9', '#a855f7', '#ec4899', '#64748b', '#22c55e', '#f97316']
export const FUND_COLORS_DARK = ['#3b82f6', '#0d9488', '#6366f1', '#d97706', '#0284c7', '#a855f7', '#ec4899', '#64748b', '#22c55e', '#f97316']
export const fundColor = (i: number, dark = false) => (dark ? FUND_COLORS_DARK : FUND_COLORS)[i % FUND_COLORS.length]

export const round2 = (n: number) => Math.round(n * 100) / 100
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Sources the participant is contributing to */
export const activeSources = (e: Election): SourceKey[] => SOURCE_KEYS.filter((k) => e[k] > 0)

/**
 * The plan's mix for each source, from the same five funds: Pre-Tax keeps the plan's balanced mix; Roth leans toward
 * growth because it grows tax-free; After-Tax holds more bonds because its earnings are taxed when withdrawn.
 */
const PLAN_SOURCE_MIX: Record<SourceKey, Record<string, number>> = {
  preTax: PLAN_DEFAULT_ALLOCATION,
  roth: { VTSAX: 30, VIMAX: 20, VBTLX: 10, VWIGX: 25, VGSLX: 15 },
  afterTax: { VTSAX: 15, VIMAX: 10, VBTLX: 45, VWIGX: 15, VGSLX: 15 },
}
/** Matching a risk level: Pre-Tax at the chosen level, Roth one step more growth, After-Tax one step steadier */
const SOURCE_RISK_STEP: Record<SourceKey, number> = { preTax: 0, roth: 1, afterTax: -1 }
export const sourceRisk = (risk: RiskKey, k: SourceKey): RiskKey => RISKS[clamp(RISKS.indexOf(risk) + SOURCE_RISK_STEP[k], 0, RISKS.length - 1)]

/** One source's funds: the plan's mix or the risk mix for that source, or that source's own Custom Mix */
export function sourceRows(e: Election, k: SourceKey): Row[] {
  if (e.mode === 'plan_selected') return Object.entries(PLAN_SOURCE_MIX[k]).map(([ticker, pct]) => ({ ticker, pct }))
  if (e.mode === 'risk_style') return recommendedFunds(sourceRisk(e.risk, k)).map((f) => ({ ticker: f.ticker, pct: f.allocation }))
  return e.ownRows[k]
}

export const rowsTotal = (rows: Row[]) => rows.reduce((s, r) => s + r.pct, 0)

/** The whole account's funds, each source weighted by its share of the contribution: for fees, not for display */
export function rowsFor(e: Election): Row[] {
  const active = activeSources(e)
  const sum = active.reduce((s, k) => s + e[k], 0) || 1
  const m = new Map<string, number>()
  for (const k of active) for (const r of sourceRows(e, k)) m.set(r.ticker, (m.get(r.ticker) ?? 0) + (r.pct * e[k]) / sum)
  return [...m.entries()].map(([ticker, pct]) => ({ ticker, pct: round2(pct) }))
}

export const fundMeta = (ticker: string) => fundCatalog.find((c) => c.ticker === ticker)

export function blendedFee(rows: Row[]): number {
  return rows.reduce((s, r) => s + (r.pct * parseFloat(fundMeta(r.ticker)?.expense ?? '0')) / 100, 0)
}

/** Allocation grouped by asset class, largest first */
export function byAssetClass(rows: Row[]): { name: string; pct: number }[] {
  const m = new Map<string, number>()
  for (const r of rows) {
    const k = fundMeta(r.ticker)?.assetClass ?? 'Other'
    m.set(k, (m.get(k) ?? 0) + r.pct)
  }
  return [...m.entries()].map(([name, pct]) => ({ name, pct })).sort((a, b) => b.pct - a.pct)
}

export const sameElection = (a: Election, b: Election) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Keeps a typed number to the shape a field allows: digits and one point, no more whole-number digits than the
 * maximum has (so 25 allows two), and at most `decimals` places. Anything still above the maximum is shown as an error.
 */
export function limitTyping(raw: string, max: number, decimals: number): string {
  const clean = raw.replace(/[^0-9.]/g, '')
  const [whole = '', ...rest] = clean.split('.')
  const w = whole.replace(/^0+(?=\d)/, '').slice(0, String(Math.floor(Math.max(0, max))).length)
  if (decimals === 0 || rest.length === 0) return w
  return `${w}.${rest.join('').slice(0, decimals)}`
}

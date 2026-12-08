import { useMemo } from 'react'
import type { TFunction } from 'i18next'
import type { AlertChannel } from '../../tracking/timeline'
import type { Allocation } from '@/features/plan/electionsData'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { ASSET_CLASSES, fundByTicker, type PlanFund } from '@/features/plan/planFunds'
import { allHoldings } from '@/features/portfolio/portfolioData'
import { usd } from '../txData'
import { useTxFlow } from '../txFlowStore'
import { TX_STEPS } from '../txSteps'

/** Move money already invested, or change where new contributions go */
export type TransferKind = 'existing' | 'future'
/** How the amount to move is given */
export type AmountMode = 'dollars' | 'percent' | 'all'

export interface TransferDraft {
  kind: TransferKind
  /** Ticker of the holding to sell from */
  from: string
  /** Ticker of the plan fund to buy; '' until chosen */
  to: string
  mode: AmountMode
  dollars: number
  /** Whole percent of the From fund */
  percent: number
  /** New mix for future contributions, in whole percent by ticker */
  mix: Allocation
  alerts: AlertChannel[]
}

export const TRANSFER_STEPS = TX_STEPS.transfer

/** Why Continue (or Submit) is off: a wording key and its values */
export interface TransferIssue {
  key: string
  params?: Record<string, string | number>
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Funds with a share above zero, in the order given */
const heldMix = (a: Allocation): Allocation => Object.fromEntries(Object.entries(a).filter(([tk, p]) => p > 0 && fundByTicker(tk)))

export const mixTotal = (a: Allocation) => Object.values(a).reduce((s, v) => s + v, 0)

function sameMix(a: Allocation, b: Allocation): boolean {
  const x = heldMix(a)
  const y = heldMix(b)
  const keys = Object.keys(x)
  return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k])
}

/** Wording key for each asset class, under `tx.transfer.class.*` */
const CLASS_KEY: Record<PlanFund['assetClass'], string> = {
  'U.S. Equity': 'us',
  'International Equity': 'intl',
  'Taxable Bond': 'bond',
  'Real Estate': 'real_estate',
}

/** Funds grouped by asset class, in the lineup's order, for a grouped picker */
export function byClass<T>(items: T[], fundOf: (item: T) => PlanFund, t: TFunction): { label: string; items: T[] }[] {
  return ASSET_CLASSES.map((c) => ({ label: t(`tx.transfer.class.${CLASS_KEY[c]}`), items: items.filter((i) => fundOf(i).assetClass === c) })).filter((g) => g.items.length > 0)
}

/** The transfer's answers so far with starting values, the holdings it acts on, and what still blocks it */
export function useTransferDraft() {
  const { data, set, clear } = useTxFlow<TransferDraft>('transfer')
  const investment = useElectionsStore((s) => s.investment)
  const holdings = useMemo(() => allHoldings(investment), [investment])
  /** Where new contributions go today: the election for all sources (kept equal to pre-tax when sources differ) */
  const currentMix = useMemo(() => heldMix(investment.allocations.all), [investment])
  const balance = round2(holdings.reduce((s, h) => s + h.value, 0))

  const d: TransferDraft = {
    kind: holdings.length ? 'existing' : 'future',
    from: holdings[0]?.ticker ?? '',
    to: '',
    mode: 'dollars',
    dollars: 0,
    percent: 0,
    mix: currentMix,
    alerts: ['email'],
    ...data,
  }
  if (!holdings.some((h) => h.ticker === d.from)) d.from = holdings[0]?.ticker ?? ''
  if (d.to && (d.to === d.from || !fundByTicker(d.to))) d.to = ''

  const fromHolding = holdings.find((h) => h.ticker === d.from)
  const fromValue = fromHolding?.value ?? 0
  const amount = d.mode === 'all' ? fromValue : d.mode === 'percent' ? round2((fromValue * d.percent) / 100) : d.dollars
  const total = mixTotal(d.mix)

  /** Shown on the amount field itself */
  const amountError: TransferIssue | null = d.mode === 'dollars' && d.dollars > fromValue ? { key: 'tx.transfer.amount_max', params: { max: usd(fromValue, true) } } : null

  let issue: TransferIssue | null = null
  if (d.kind === 'existing') {
    if (!fromHolding) issue = { key: 'tx.transfer.hint_from' }
    else if (!d.to) issue = { key: 'tx.transfer.hint_to' }
    else if (amountError) issue = amountError
    else if (amount <= 0) issue = { key: 'tx.transfer.hint_amount' }
  } else if (total < 100) issue = { key: 'tx.transfer.hint_under', params: { left: 100 - total } }
  else if (total > 100) issue = { key: 'tx.transfer.hint_over', params: { over: total - 100 } }
  else if (sameMix(d.mix, currentMix)) issue = { key: 'tx.transfer.hint_same' }

  return { d, set, clear, investment, holdings, balance, fromHolding, amount, currentMix, total, amountError, issue, newMix: heldMix(d.mix) }
}

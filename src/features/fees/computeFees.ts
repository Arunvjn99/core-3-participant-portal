/** A fund the participant holds, at its current value, with its own expense ratio */
export interface FundHolding {
  name: string
  ticker: string
  value: number
  /** Fund expense ratio, % per year */
  expenseRatioPct: number
}

export interface FeeInputs {
  /** The participant's Total Balance across every plan */
  balance: number
  /** Their funds across every plan; these add up to the balance */
  holdings: FundHolding[]
  admin: { assetBasedPct: number; recordkeepingFlat: number }
  /** One-time fees already charged this year */
  serviceFees: { id: string; type: string; amount: number; at: number }[]
  /** Years and gross annual growth for the "impact over time" illustration */
  impactYears?: number
  grossGrowthPct?: number
}

export interface FundFeeLine {
  name: string
  ticker: string
  value: number
  expenseRatioPct: number
  annualCost: number
  /** Share of total investment fees, % */
  shareOfFees: number
}

export interface FeeReport {
  funds: FundFeeLine[]
  investmentFees: number
  /** Expense ratio across the funds held, weighted by value, % per year */
  weightedExpenseRatioPct: number
  adminAssetFee: number
  adminFlatFee: number
  /** Ongoing fees per year: investment + administration */
  totalAnnual: number
  /** Ongoing fees as a % of the balance */
  effectivePct: number
  /** Ongoing fees per $1,000 invested */
  per1000: number
  serviceFeesTotal: number
  serviceFees: FeeInputs['serviceFees']
  impact: { years: number; growthPct: number; withoutFees: number; withFees: number; difference: number }
}

const cents = (n: number) => Math.round(n * 100) / 100

export function computeFeeReport(input: FeeInputs): FeeReport {
  const { balance, holdings, admin, serviceFees } = input

  const lines = holdings
    .filter((h) => h.value > 0)
    .map((h) => ({ name: h.name, ticker: h.ticker, value: cents(h.value), expenseRatioPct: h.expenseRatioPct, annualCost: cents((h.value * h.expenseRatioPct) / 100) }))
  const investmentFees = cents(lines.reduce((s, l) => s + l.annualCost, 0))
  const invested = lines.reduce((s, l) => s + l.value, 0)
  const weightedExpenseRatioPct = invested > 0 ? lines.reduce((s, l) => s + l.value * l.expenseRatioPct, 0) / invested : 0
  const funds: FundFeeLine[] = lines.map((l) => ({
    ...l,
    shareOfFees: investmentFees > 0 ? (l.annualCost / investmentFees) * 100 : 0,
  }))

  const adminAssetFee = cents((balance * admin.assetBasedPct) / 100)
  const adminFlatFee = admin.recordkeepingFlat
  const totalAnnual = cents(investmentFees + adminAssetFee + adminFlatFee)
  const effectivePct = balance > 0 ? (totalAnnual / balance) * 100 : 0

  // Illustration only: lump sum, no further contributions, constant growth.
  const years = input.impactYears ?? 20
  const growthPct = input.grossGrowthPct ?? 6
  const withoutFees = balance * Math.pow(1 + growthPct / 100, years)
  const withFees = balance * Math.pow(1 + (growthPct - effectivePct) / 100, years)

  return {
    funds,
    investmentFees,
    weightedExpenseRatioPct,
    adminAssetFee,
    adminFlatFee,
    totalAnnual,
    effectivePct,
    per1000: effectivePct * 10,
    serviceFeesTotal: serviceFees.reduce((s, f) => s + f.amount, 0),
    serviceFees,
    impact: { years, growthPct, withoutFees, withFees, difference: withoutFees - withFees },
  }
}

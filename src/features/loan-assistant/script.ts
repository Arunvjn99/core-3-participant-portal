/**
 * How the scripted assistant reads what the participant types: a few patterns in English and Spanish, no model.
 * Anything it doesn't recognise gets a scripted fallback with the choices on screen.
 */

export type Intent = 'advice' | 'approval' | 'exception' | 'withdrawal' | 'loan' | 'other'

const ADVICE = /\b(should|recommend|best|better|worth it|advise|advice|suggest|good idea|which (term|one|option)|deber[ií]a|recomiend|mejor|conviene|aconsej)/i
const APPROVAL = /\b(approv|guarantee|instant|aprob|garantiz)/i
const EXCEPTION = /\b(exception|waive|override|bend the rule|excepci[oó]n|exentar)/i
const WITHDRAWAL = /\b(withdraw|take (money )?out|cash out|retir|sacar)/i
const LOAN = /\b(borrow|loan|pr[eé]stamo|prestado)/i

export function classify(text: string): Intent {
  if (APPROVAL.test(text)) return 'approval'
  if (ADVICE.test(text)) return 'advice'
  if (EXCEPTION.test(text)) return 'exception'
  if (LOAN.test(text)) return 'loan'
  if (WITHDRAWAL.test(text)) return 'withdrawal'
  return 'other'
}

const TERM = /(\d+(?:[.,]\d+)?)\s*-?\s*(years?|yrs?|y\b|años?|months?|mos?\b|meses|mes\b)/i

/** A term in months when the text names one ("3 years", "36 months", "2 años") */
export function parseTermMonths(text: string): number | undefined {
  const m = TERM.exec(text)
  if (!m) return undefined
  const n = Number(m[1].replace(',', '.'))
  const months = /^(y|a)/i.test(m[2]) ? n * 12 : n
  return Number.isInteger(months) && months > 0 ? months : undefined
}

/**
 * A dollar amount when the text names one: "$5,000", "5000", "5k", "$4.5k", "5 mil". Bare numbers under 100 and numbers
 * that are a term ("3 years") are not amounts.
 */
export function parseAmount(text: string): number | undefined {
  const withoutTerm = text.replace(new RegExp(TERM.source, 'gi'), ' ')
  const re = /(\$|usd\s*)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(k\b|mil\b|thousand)?/gi
  for (const m of withoutTerm.matchAll(re)) {
    const [, dollar, whole, frac, unit] = m
    let n = Number(`${whole.replace(/,/g, '')}${frac ? `.${frac}` : ''}`)
    if (unit) n *= 1000
    if (dollar || unit || n >= 100) return Math.round(n * 100) / 100
  }
  return undefined
}

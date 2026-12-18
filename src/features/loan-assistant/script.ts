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
  // "5.000" is how Spanish writes five thousand
  const withoutTerm = text.replace(new RegExp(TERM.source, 'gi'), ' ').replace(/\b(\d{1,3})((?:\.\d{3})+)(?![\d.,])/g, (_, a: string, b: string) => a + b.replace(/\./g, ''))
  const re = /(\$|usd\s*)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(k\b|mil\b|thousand)?/gi
  for (const m of withoutTerm.matchAll(re)) {
    const [, dollar, whole, frac, unit] = m
    let n = Number(`${whole.replace(/,/g, '')}${frac ? `.${frac}` : ''}`)
    if (unit) n *= 1000
    if (dollar || unit || n >= 100) return Math.round(n * 100) / 100
  }
  return undefined
}

/** What was typed in an amount field: "$5,000", "5000", "5,000.50" and, as Spanish writes it, "5.000". NaN when it isn't a number. */
export function parseAmountText(text: string | undefined): number | undefined {
  if (!text?.trim()) return undefined
  let s = text.replace(/[$\s]/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  return Number(s)
}

/** A question about the plan's loan rules that the checks can answer */
export type LoanTopic = 'rate' | 'fees' | 'limit' | 'types' | 'terms' | 'pay'

const TOPICS: [LoanTopic, RegExp][] = [
  ['types', /\b(types?|kinds?|tipos?|clases?)\b/i],
  ['rate', /\b(rate|interest|apr|tasa|inter[eé]s)/i],
  ['fees', /\b(fees?|cost|charges?|comisi[oó]n|comisiones|costo|cargo)/i],
  ['limit', /\b(how much can|max(imum)?|limit|most i can|available|cu[aá]nto puedo|m[aá]ximo|l[ií]mite|disponible)/i],
  ['terms', /\b(how long|terms?|plazos?|cu[aá]nto tiempo)\b/i],
  ['pay', /\b(paycheck|payments?|repay|deduct|pay schedule|pagos?|n[oó]mina|descuento)/i],
]

/** Which rule a question is about, if it's one the assistant can answer from what it checked */
export function loanTopic(text: string): LoanTopic | undefined {
  return TOPICS.find(([, re]) => re.test(text))?.[0]
}

const YES = /^\s*(yes|yeah|yep|ok(ay)?|sure|s[ií]|vale|claro|de acuerdo|adelante)\b[\s,.!]*((please|por favor|go ahead|do it|submit( it)?|send( it)?|env[ií]al[oa])[\s,.!]*)*$/i
const SUBMIT = /\b(submit|send|apply|confirm|enviar|env[ií]a(l[oa])?|solicitar|confirm(o|ar))\b/i

/** A go-ahead typed in the chat ("yes", "submit it"). It never sends anything: only the review's button does. */
export function isYes(text: string): boolean {
  return YES.test(text) || (SUBMIT.test(text) && !text.includes('?'))
}

/** A bare number typed while the terms are on offer: "3" means 3 years */
export function parseTermReply(text: string): number | undefined {
  const m = /^\s*(\d{1,2})\s*\.?\s*$/.exec(text)
  return m ? Number(m[1]) * 12 : undefined
}

const LOAN_TYPES: ['personal' | 'home' | 'educational', RegExp][] = [
  ['home', /\b(home|house|housing|mortgage|vivienda|casa|hipotecari\w*)\b/i],
  ['educational', /\b(educat\w*|school|tuition|college|universit\w*|educaci[oó]n|educativo|estudios?|escuela|universidad)\b/i],
  ['personal', /\bpersonal\b/i],
]

/** A loan type when the text names exactly one ("a home loan", "préstamo educativo") */
export function parseLoanType(text: string): 'personal' | 'home' | 'educational' | undefined {
  const found = LOAN_TYPES.filter(([, re]) => re.test(text))
  return found.length === 1 ? found[0][0] : undefined
}

export const APP_NAME = 'Participant Portal'
export const APP_VERSION = 'v1'
export const DEFAULT_VERSION = 'v1'

export const ROUTES = {
  LOGIN: `/${APP_VERSION}/login`,
  SIGNUP: `/${APP_VERSION}/signup`,
  VERIFY_OTP: `/${APP_VERSION}/verify`,
  FORGOT_PASSWORD: `/${APP_VERSION}/forgot-password`,
  RESET_PASSWORD: `/${APP_VERSION}/reset-password`,
  /** Legacy entry: redirects to pre- or post-enrollment dashboard based on status */
  DASHBOARD: '/dashboard',
  PRE_ENROLLMENT_DASHBOARD: '/pre-enrollment-dashboard',
  POST_ENROLLMENT_DASHBOARD: '/post-enrollment-dashboard',
  ENROLLMENT: '/enrollment',
  TRANSACTIONS: '/transactions',
} as const

/** Use for navigation when enrollment completion is known (e.g. after login redirect). */
export function dashboardPath(enrollmentComplete: boolean): string {
  return enrollmentComplete ? ROUTES.POST_ENROLLMENT_DASHBOARD : ROUTES.PRE_ENROLLMENT_DASHBOARD
}

function trimEnv(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

/** True when URL/key look like README placeholders or are empty — do not create a real Supabase client. */
function isPlaceholderSupabaseUrl(url: string): boolean {
  if (!url) return true
  const lower = url.toLowerCase()
  return lower.includes('your-project.supabase.co') || lower.includes('your_project.supabase.co')
}

function isPlaceholderAnonKey(key: string): boolean {
  if (!key) return true
  const k = key.trim().toLowerCase()
  return k === 'your-anon-key' || k.startsWith('your-anon')
}

/** Non-empty env vars that are not template placeholders; required to enable live Supabase. */
export function hasValidSupabaseEnv(): boolean {
  const url = trimEnv(import.meta.env.VITE_SUPABASE_URL)
  const key = trimEnv(import.meta.env.VITE_SUPABASE_ANON_KEY)
  if (!url || !key) return false
  if (isPlaceholderSupabaseUrl(url)) return false
  if (isPlaceholderAnonKey(key)) return false
  if (!url.startsWith('https://')) return false
  return true
}

const DEMO_MODE = !hasValidSupabaseEnv()
const DEBUG_BYPASS_AUTH = import.meta.env.VITE_DEBUG_BYPASS_AUTH === 'true'

export const ENV = {
  SUPABASE_URL: trimEnv(import.meta.env.VITE_SUPABASE_URL) || undefined,
  SUPABASE_ANON_KEY: trimEnv(import.meta.env.VITE_SUPABASE_ANON_KEY) || undefined,
  DEBUG_BYPASS_AUTH,
  DEMO_MODE,
  /**
   * Signs in a fake demo participant. Only ever true in a local dev server (`vite`) with no Supabase
   * configured; production builds ignore VITE_DEBUG_BYPASS_AUTH.
   */
  LOCAL_DEMO_BYPASS: DEBUG_BYPASS_AUTH && DEMO_MODE && import.meta.env.DEV,
} as const

const env = import.meta.env as Record<string, string | undefined>

/**
 * Privacy, terms, and help URLs. Set `VITE_PRIVACY_POLICY_URL`, `VITE_TERMS_OF_SERVICE_URL`, or
 * `VITE_HELP_CENTER_URL` to a full `https://` URL to open an external site; otherwise in-app routes apply.
 */
function legalHrefFromEnv(key: string, fallbackPath: string): string {
  const raw = trimEnv(env[key])
  if (!raw) return fallbackPath
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw.startsWith('/')) return raw
  return fallbackPath
}

export const LEGAL = {
  privacyPolicyHref: legalHrefFromEnv('VITE_PRIVACY_POLICY_URL', '/privacy'),
  termsOfServiceHref: legalHrefFromEnv('VITE_TERMS_OF_SERVICE_URL', '/terms'),
  helpCenterHref: legalHrefFromEnv('VITE_HELP_CENTER_URL', '/help'),
} as const

/**
 * Retirement Edge, the annuity portal the post-enrollment dashboard links to. Set `VITE_ANNUITY_PORTAL_URL` to a full
 * `https://` URL to point the link somewhere else.
 */
export const ANNUITY_PORTAL_URL = (() => {
  const raw = trimEnv(env.VITE_ANNUITY_PORTAL_URL)
  return /^https:\/\//i.test(raw) ? raw : 'https://pacificlife-dev.retirement-edge.com/'
})()

export function isExternalUrl(href: string): boolean {
  return /^https?:\/\//i.test(href)
}

export const STORAGE_KEYS = {
  OTP_VERIFIED: 'otp_verified',
  ENROLLMENT_DRAFT: 'enrollment_draft',
  THEME: 'theme',
  BRAND: 'brand',
} as const

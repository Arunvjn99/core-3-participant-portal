import { useElectionsStore } from '@/features/plan/electionsStore'
import { useEffect, useState, useRef, type MouseEvent as ReactMouseEvent } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  Search,
  Bell,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Globe,
  ChevronDown,
  Check,
  CircleHelp,
  Banknote,
} from 'lucide-react'
import { APP_ICONS, AppIcon } from '@/design-system/icons'
import { useTranslation } from 'react-i18next'
import { LANGUAGE_MENU_LANGS, type LanguageMenuLang } from '@/core/i18n'
import { useAuth } from '@/core/hooks/useAuth'
import { useUser } from '@/core/hooks/useUser'
import { useTheme } from '@/core/hooks/useTheme'
import { useAIStore } from '@/core/store/aiStore'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import AppFooter from '@/features/dashboard/components/AppFooter'
import { supabase } from '@/core/supabase'
import { useNotifications } from '@/features/notifications/useNotifications'
import { NotificationPanel } from '@/features/notifications/NotificationPanel'
import { LEGAL, ROUTES } from '@/lib/constants'
import { LegalHrefLink } from '@/features/legal/components/LegalHrefLink'
import CoreLogo from '@/components/ui/CoreLogo'

const LOANS_HREF = '/loans-withdrawals'
/** The loan and withdrawal flows live under /transactions, but belong to Loans & Withdrawals in the nav, not to Transactions */
const isLoanFlow = (pathname: string) => /^\/transactions\/(loan|withdrawal)(\/|$)/.test(pathname)

function getNavItems(isEnrolled: boolean) {
  const items = [
    {
      labelKey: isEnrolled ? 'nav.post_enrollment_dashboard' : 'nav.pre_enrollment_dashboard',
      href: isEnrolled ? ROUTES.POST_ENROLLMENT_DASHBOARD : ROUTES.PRE_ENROLLMENT_DASHBOARD,
      icon: APP_ICONS.home,
    },
    {
      // Before enrolling, My Plan opens the same one-step enrollment as the dashboard's main button
      labelKey: 'nav.my_plan',
      href: isEnrolled ? '/enrollment/manage' : '/enrollment/quick',
      icon: APP_ICONS.contributions,
    },
    { labelKey: 'nav.investments', href: '/investments', icon: APP_ICONS.investments },
    // Loans and withdrawals have their own page, apart from Transactions
    { labelKey: 'nav.loans_withdrawals', href: LOANS_HREF, icon: Banknote },
    { labelKey: 'nav.transactions', href: '/transactions', icon: APP_ICONS.transactions },
    { labelKey: 'nav.documents', href: '/documents', icon: APP_ICONS.documents },
  ]
  // Profile lives in the avatar menu. Before enrolling there's no balance, loan, request or statement yet,
  // so only the pages that work without one show: the dashboard and the way in to enrolling
  return isEnrolled ? items : items.slice(0, 2)
}

function isNavActive(href: string, pathname: string): boolean {
  if (href === ROUTES.PRE_ENROLLMENT_DASHBOARD || href === ROUTES.POST_ENROLLMENT_DASHBOARD) {
    return pathname === href || pathname === ROUTES.DASHBOARD
  }
  if (href === '/enrollment/plan' || href === '/enrollment/manage')
    return pathname.startsWith('/enrollment')
  if (href === LOANS_HREF) return pathname.startsWith(LOANS_HREF) || isLoanFlow(pathname)
  if (href === '/transactions') return pathname.startsWith(href) && !isLoanFlow(pathname)
  return pathname.startsWith(href)
}

/**
 * A mouse click on a header link or the theme switch lets go of focus straight after, so the browser draws no blue
 * outline round it. Keyboard presses (detail 0) keep focus, so keyboard users still see where they are.
 */
const dropMouseFocus = (e: ReactMouseEvent<HTMLElement>) => {
  if (e.detail > 0) e.currentTarget.blur()
}

export function AppShell() {
  const { signOut, user } = useAuth()
  const { profile } = useUser()
  const { resolvedMode, setMode } = useTheme()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const toggleSearch = useAIStore((s) => s.toggleSearch)
  const openChat = useAIStore((s) => s.openChat)
  const enrollmentStatus = useEnrollmentDraftStore((s) => s.enrollmentStatus)
  const isEnrolled = enrollmentStatus === 'complete'
  const navItems = getNavItems(isEnrolled)
  const [userDisplayName, setUserDisplayName] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notifications = useNotifications()
  const hasUnreadNotifications = notifications.unreadCount > 0
  const userMenuRef = useRef<HTMLDivElement>(null)
  const langMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function loadDisplayName() {
      if (!supabase) {
        setUserDisplayName((user?.user_metadata?.full_name as string | undefined) || user?.email?.split('@')[0] || '')
        return
      }
      const {
        data: { user: u },
      } = await supabase.auth.getUser()
      if (!u) return
      const meta = u.user_metadata as Record<string, string | undefined> | undefined
      const fullName =
        meta?.full_name ||
        `${meta?.first_name || ''} ${meta?.last_name || ''}`.trim() ||
        u.email?.split('@')[0] ||
        'User'
      setUserDisplayName(fullName)
    }
    void loadDisplayName()
  }, [user?.email])

  const initials =
    profile?.full_name
      ?.split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ||
    user?.email?.slice(0, 2).toUpperCase() ||
    'U'

  const avatarInitials = userDisplayName
    ? userDisplayName
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : initials

  const avatarLetter = (avatarInitials || initials || 'U').slice(0, 1).toUpperCase()
  const menuLangBase = ((i18n.language || 'en').split('-')[0] || 'en').toLowerCase()
  const menuLang: LanguageMenuLang = LANGUAGE_MENU_LANGS.includes(menuLangBase as LanguageMenuLang)
    ? (menuLangBase as LanguageMenuLang)
    : 'en'

  const handleSignOut = async () => {
    useEnrollmentDraftStore.getState().resetEnrollment()
    useElectionsStore.getState().reset()
    try {
      const p = useEnrollmentDraftStore.persist
      if (p?.clearStorage) {
        await Promise.resolve(p.clearStorage())
      }
    } catch {
      /* ignore */
    }
    await signOut()
    navigate('/login')
  }

  const toggleTheme = () => setMode(resolvedMode === 'dark' ? 'light' : 'dark')

  const changeLang = (lng: LanguageMenuLang) => {
    void i18n.changeLanguage(lng)
    setLangMenuOpen(false)
  }

  useEffect(() => {
    setUserMenuOpen(false)
    setLangMenuOpen(false)
    setNotificationsOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!userMenuOpen) return
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [userMenuOpen])

  useEffect(() => {
    if (!langMenuOpen) return
    const onClick = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [langMenuOpen])

  useEffect(() => {
    if (!userMenuOpen && !langMenuOpen && !notificationsOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false)
        setLangMenuOpen(false)
        setNotificationsOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [userMenuOpen, langMenuOpen, notificationsOpen])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        toggleSearch()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleSearch])

  return (
    <div className="flex min-h-screen flex-col bg-surface-page">
      <header className="sticky top-0 z-50 border-b border-border-default bg-surface-card">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-2 xl:gap-4">
            <div className="flex min-w-0 shrink-0 items-center gap-2.5">
              {/* Placeholder logo until the real brand mark is supplied */}
              <Link to={user ? navItems[0].href : ROUTES.LOGIN} aria-label={t(navItems[0].labelKey)} onClick={dropMouseFocus} className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <CoreLogo className="h-8 w-auto" />
              </Link>
            </div>

            {/* Six items with Loans & Withdrawals: words only (the header is capped at 1280px), with slightly smaller text
                and padding on small laptops, so the bar never runs into the logo or the icons on the right */}
            <nav className="hidden min-w-0 flex-1 items-center justify-center lg:flex xl:gap-0.5">
              {navItems.map((item) => {
                const active = isNavActive(item.href, location.pathname)
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={dropMouseFocus}
                    data-brand-nav-active={active ? '' : undefined}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary xl:px-2.5 xl:text-sm ${
                      active
                        ? ''
                        : 'text-text-secondary hover:bg-surface-elevated hover:text-text-primary dark:hover:text-text-primary'
                    }`}
                  >
                    <span>{t(item.labelKey)}</span>
                  </Link>
                )
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={toggleSearch}
                className="hidden group h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-90 motion-reduce:active:scale-100 dark:hover:text-blue-300 sm:flex"
                aria-label={t('nav.open_search')}
              >
                <AppIcon icon={Search} className="transition-transform duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none group-hover:-rotate-12 group-hover:scale-110" />
              </button>
              {/* Help Center: from tablet width up; on phones it is in the menu, as the bar has no room */}
              <LegalHrefLink
                href={LEGAL.helpCenterHref}
                aria-label={t('footer.help')}
                title={t('footer.help')}
                className="hidden group h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-90 motion-reduce:active:scale-100 dark:hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex"
              >
                <AppIcon icon={CircleHelp} className="group-hover:animate-[header-icon-wobble_0.6s_ease-in-out] motion-reduce:!animate-none" />
              </LegalHrefLink>
              <button
                type="button"
                onClick={(e) => {
                  dropMouseFocus(e)
                  toggleTheme()
                }}
                className="hidden group h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-90 motion-reduce:active:scale-100 dark:hover:text-blue-300 sm:flex"
                aria-label={t('nav.toggle_theme')}
              >
                {resolvedMode === 'dark' ? (
                  <AppIcon icon={Sun} className="animate-[header-theme-swap_0.45s_ease-out] transition-transform duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none duration-500 group-hover:rotate-90 motion-reduce:animate-none" />
                ) : (
                  <AppIcon icon={Moon} className="animate-[header-theme-swap_0.45s_ease-out] transition-transform duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none group-hover:-rotate-[25deg] group-hover:scale-110 motion-reduce:animate-none" />
                )}
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(true)
                    setLangMenuOpen(false)
                    setUserMenuOpen(false)
                  }}
                  className="relative flex group h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-90 motion-reduce:active:scale-100 dark:hover:text-blue-300"
                  aria-label={t('nav.notifications')}
                  aria-expanded={notificationsOpen}
                  aria-haspopup="dialog"
                >
                  <AppIcon icon={Bell} className="origin-top group-hover:animate-[header-bell-ring_0.7s_ease-in-out] motion-reduce:!animate-none" />
                  {hasUnreadNotifications && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-surface-card"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                      aria-hidden
                    />
                  )}
                </button>
              </div>
              <div className="relative" ref={langMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setLangMenuOpen((o) => !o)
                    setUserMenuOpen(false)
                    setNotificationsOpen(false)
                  }}
                  className="group flex h-9 max-w-[11rem] min-w-0 items-center gap-1.5 rounded-lg px-2 text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-95 motion-reduce:active:scale-100 dark:hover:text-blue-300 sm:gap-2 sm:px-2.5"
                  aria-label={`${t('language')}: ${t(`lang.${menuLang}`)}`}
                  aria-expanded={langMenuOpen}
                  aria-haspopup="listbox"
                >
                  <AppIcon icon={Globe} className="transition-transform duration-700 ease-in-out group-hover:rotate-180 motion-reduce:transform-none motion-reduce:transition-none" />
                  {/* Below wide screens the globe shows alone, so the header fits; the name is still in the button's label */}
                  <span className="hidden min-w-0 truncate text-sm font-medium text-text-primary xl:block">
                    {t(`lang.${menuLang}`)}
                  </span>
                </button>
                {langMenuOpen && (
                  <div
                    role="listbox"
                    aria-label={t('language')}
                    className="absolute right-0 top-full z-[60] mt-1 min-w-[140px] overflow-hidden rounded-[10px] border border-border-default bg-surface-card p-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.1)]"
                  >
                    {LANGUAGE_MENU_LANGS.map((lng) => {
                      const active = menuLang === lng
                      const flag = lng === 'en' ? '🇺🇸' : lng === 'es' ? '🇪🇸' : '🇫🇷'
                      return (
                        <button
                          key={lng}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => changeLang(lng)}
                          className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-[13px] transition-colors ${
                            active
                              ? 'font-medium text-text-primary'
                              : 'text-text-primary hover:bg-surface-elevated'
                          }`}
                        >
                          <span aria-hidden className="shrink-0 text-base leading-none">
                            {flag}
                          </span>
                          <span className="min-w-0 flex-1 text-left">{t(`lang.${lng}`)}</span>
                          {active ? (
                            <Check
                              className="h-4 w-4 shrink-0 text-[color:var(--brand-primary)]"
                              aria-hidden
                            />
                          ) : (
                            <span className="h-4 w-4 shrink-0" aria-hidden />
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
              <div className="relative ml-1" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((o) => !o)
                    setLangMenuOpen(false)
                    setNotificationsOpen(false)
                  }}
                  className="group flex items-center gap-1 rounded-lg border-2 border-transparent bg-surface-card py-1 pl-1 pr-1.5 transition-colors duration-150 hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-primary)]/35 focus-visible:ring-offset-2"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-label={t('nav.user_menu')}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white transition-[transform,box-shadow] duration-200 group-hover:scale-105 group-hover:shadow-[0_4px_12px_-4px_rgba(37,99,235,0.6)] motion-reduce:transform-none"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    {avatarLetter}
                  </span>
                  <AppIcon
                    icon={ChevronDown}
                    size="inline"
                    className={`text-slate-600 transition-transform dark:text-slate-300 ${userMenuOpen ? 'rotate-180' : 'group-hover:translate-y-0.5'} motion-reduce:transition-none`}
                  />
                </button>
                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-[60] mt-2 w-[min(100vw-2rem,17.5rem)] overflow-hidden rounded-xl border border-border-default bg-surface-elevated shadow-lg"
                  >
                    <div className="py-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full px-4 py-2.5 text-left text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                        onClick={() => {
                          openChat()
                          setUserMenuOpen(false)
                        }}
                      >
                        {t('nav.share_feedback')}
                      </button>
                      <Link
                        role="menuitem"
                        to="/profile"
                        className="block px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        {t('nav.my_profile')}
                      </Link>
                      <Link
                        role="menuitem"
                        to="/profile"
                        className="block px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        {t('nav.settings')}
                      </Link>
                      <Link
                        role="menuitem"
                        to="/service-requests"
                        className="block px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        {t('nav.service_requests')}
                      </Link>
                      {isEnrolled && (
                        <Link
                          role="menuitem"
                          to="/outside-assets"
                          className="block px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          {t('outside_assets.nav_label')}
                        </Link>
                      )}
                      <Link
                        role="menuitem"
                        to="/profile?section=security"
                        className="block px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        {t('nav.change_password')}
                      </Link>
                    </div>
                    <div className="border-t border-slate-200 dark:border-gray-700" />
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full px-4 py-3 text-left text-sm font-normal text-slate-900 transition-colors hover:bg-slate-200/60 dark:text-white dark:hover:bg-white/10"
                      onClick={() => {
                        setUserMenuOpen(false)
                        void handleSignOut()
                      }}
                    >
                      {t('nav.log_out')}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((o) => !o)}
                className="ml-1 flex group h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,transform] duration-200 hover:bg-surface-elevated hover:text-primary active:scale-90 motion-reduce:active:scale-100 dark:hover:text-blue-300 lg:hidden"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <AppIcon icon={X} size="item" /> : <AppIcon icon={Menu} size="item" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border-default bg-surface-card pb-3 lg:hidden">
            <div className="mx-auto max-w-7xl px-4">
              {navItems.map((item) => {
                const active = isNavActive(item.href, location.pathname)
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={(e) => {
                      dropMouseFocus(e)
                      setMobileMenuOpen(false)
                    }}
                    data-brand-nav-active={active ? '' : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 transition-all ${
                      active ? 'font-semibold' : 'text-text-primary hover:bg-surface-elevated'
                    }`}
                  >
                    <AppIcon icon={item.icon} size="item" />
                    <span className="text-sm font-medium">{t(item.labelKey)}</span>
                  </Link>
                )
              })}
              <div className="mt-2 border-t border-border-default pt-2">
                {/* The bar's Help icon is hidden on phones, so Help Center is here instead */}
                <LegalHrefLink
                  href={LEGAL.helpCenterHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-text-primary transition-all hover:bg-surface-elevated sm:hidden"
                >
                  <AppIcon icon={CircleHelp} size="item" />
                  <span className="text-sm font-medium">{t('footer.help')}</span>
                </LegalHrefLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    void handleSignOut()
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-text-primary transition-all hover:bg-surface-elevated"
                >
                  <AppIcon icon={LogOut} size="item" />
                  <span className="text-sm font-medium">{t('nav.sign_out')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <NotificationPanel
        open={notificationsOpen}
        onClose={() => {
          setNotificationsOpen(false)
          notifications.markAllRead()
        }}
        notifications={notifications}
      />

      {/* Fills the window on short pages, so the footer sits at the bottom; on longer pages the footer follows the content.
          The bottom padding is the floating Ask CORE AI button's room at the end of the page, so it never sits on content. */}
      <div className="flex flex-1 flex-col overflow-auto bg-surface-page">
          <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 pb-20 pt-4 sm:px-6 lg:px-8">
            <AnimatePresence>
              <main id="main-content" className="flex min-h-0 min-w-0 flex-1 flex-col">
                <Outlet />
              </main>
            </AnimatePresence>
          </div>
      </div>

      <AppFooter />
    </div>
  )
}

export default AppShell

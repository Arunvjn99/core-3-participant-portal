import { useTranslation } from 'react-i18next'
import { useBrandTheme } from '@/core/theme/BrandThemeContext'
import { LEGAL } from '@/lib/constants'
import { LegalHrefLink } from '@/features/legal/components/LegalHrefLink'
import CoreLogo from '@/components/ui/CoreLogo'

/** Legal links: a full 44px tap target on phones, plain text links from tablet up */
const LINK =
  'inline-flex min-h-11 items-center rounded-md px-2 transition-colors hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-h-0 md:px-0 dark:hover:text-gray-200'

/**
 * The app footer. From tablet up it is one row: logo and copyright on the left, the legal links on the right.
 * On phones it stacks on the page's left edge, like the content above it: the logo, the links as proper tap targets,
 * then the copyright, with room under it for the home bar. The logo is faded only where it can be hovered.
 */
export default function AppFooter() {
  const { t } = useTranslation()
  // useBrandTheme is available for any future brand-specific footer customisation
  void useBrandTheme()

  const year = new Date().getFullYear()

  return (
    <footer className="mt-auto border-t border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 md:py-6 lg:px-8">
        <div className="flex flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-3">
          <CoreLogo className="h-6 w-auto object-contain md:opacity-70 md:transition-opacity md:hover:opacity-100" />

          {/* Last on phones, beside the logo from tablet up */}
          <span className="order-3 text-xs text-gray-600 md:order-none dark:text-gray-400">{t('footer.copyright', { year })}</span>

          {/* Help Center lives in the top bar, next to search */}
          <div className="order-2 -ml-2 flex flex-wrap items-center gap-x-2 text-[13px] font-medium text-gray-600 md:order-none md:ml-auto md:gap-x-6 md:text-xs dark:text-gray-400">
            <LegalHrefLink href={LEGAL.privacyPolicyHref} className={LINK}>
              {t('footer.privacy')}
            </LegalHrefLink>
            <LegalHrefLink href={LEGAL.termsOfServiceHref} className={LINK}>
              {t('footer.terms')}
            </LegalHrefLink>
          </div>
        </div>
      </div>
    </footer>
  )
}

import type { TFunction } from 'i18next'

/**
 * The plan's asset classes are Morningstar's category groups, the same list CORE uses (U.S. Equity, Sector Equity,
 * International Equity, Taxable Bond and the rest). A fund's own Morningstar category, such as "Real Estate", is its
 * category, not its asset class.
 */
const KEY: Record<string, string> = { 'U.S. Equity': 'us_equity', 'International Equity': 'intl_equity', 'Taxable Bond': 'taxable_bond', 'Sector Equity': 'sector_equity' }

/** An asset class's name in the participant's language */
export const classLabel = (t: TFunction, cls: string) => (KEY[cls] ? t(`investments.hero.class_${KEY[cls]}`) : cls)

/** Each class's dot, in the colour of its slice of the banner's pie, so a class looks the same everywhere on the page */
export const CLASS_DOT: Record<string, string> = { 'U.S. Equity': '#FD7D89', 'Taxable Bond': '#FDB229', 'International Equity': '#FB9E66', 'Sector Equity': '#81BDFD' }
export const SPARE_DOT = '#94A3B8'

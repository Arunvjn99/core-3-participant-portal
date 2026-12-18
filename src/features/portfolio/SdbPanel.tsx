import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { SDB_ACCOUNTS } from './portfolioData'
import { Briefcase } from 'lucide-react'
import { cn } from '@/lib/cn'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { CenterCard } from '@/features/transactions/tx/center/centerParts'
import { TABLE_HEAD, TABLE_ROW, TABLE_WRAP } from '@/features/investments/invStyles'
import { InvHeader } from '@/features/investments/invUi'

/** Self-directed brokerage accounts, shown once the participant has opted in. */
export function SdbPanel() {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const optedIn = useElectionsStore((s) => s.investment.sdbOptedIn)

  if (!optedIn) {
    return (
      <CenterCard className="flex flex-col items-center px-6 py-10 text-center sm:py-12">
        <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-white/[0.07] dark:text-slate-200">
          <Briefcase className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-[18px] font-semibold text-[#0B1533] dark:text-white">{t('portfolio.sdb.not_in_title')}</h2>
        <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">{t('portfolio.sdb.not_in_body')}</p>
        <Link to="/enrollment/manage/roth-401k" className={cn(PILL_SECONDARY, 'mt-5 h-10 px-5 text-[14px] shadow-none')}>{t('portfolio.sdb.opt_in')}</Link>
      </CenterCard>
    )
  }

  return (
    <CenterCard>
      <InvHeader title={t('portfolio.sdb.title')} />
      <div className={TABLE_WRAP}>
        <table className="w-full min-w-[30rem] text-left text-[14px]">
          <thead className={TABLE_HEAD}>
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">{t('portfolio.sdb.col_number')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{t('portfolio.sdb.col_type')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{t('portfolio.sdb.col_updated_on')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">{t('portfolio.sdb.col_updated_through')}</th>
            </tr>
          </thead>
          <tbody>
            {SDB_ACCOUNTS.map((a) => (
              <tr key={a.number} className={TABLE_ROW}>
                <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-white">{`••••••${a.number.slice(-4)}`}</td>
                <td className="px-4 py-3.5 text-slate-700 dark:text-slate-200">{t(`portfolio.sdb.type_${a.type}`)}</td>
                <td className="px-4 py-3.5 tabular-nums text-slate-700 dark:text-slate-200">{new Date(`${a.updatedOn}T00:00:00`).toLocaleDateString(locale)}</td>
                <td className="px-4 py-3.5 text-slate-700 dark:text-slate-200">{t(`portfolio.sdb.through_${a.updatedThrough}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CenterCard>
  )
}

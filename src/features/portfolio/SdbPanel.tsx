import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAppDateLocale } from '@/lib/dateLocale'
import { useElectionsStore } from '@/features/plan/electionsStore'
import { SDB_ACCOUNTS } from './portfolioData'
import { Briefcase } from 'lucide-react'
import { cn } from '@/lib/cn'
import { PILL_SECONDARY } from '@/features/enrollment/enrollmentUi'
import { CenterCard, CenterCardHeader } from '@/features/transactions/tx/center/centerParts'
import { TABLE_HEAD, TABLE_WRAP } from '@/features/investments/invStyles'

/** Self-directed brokerage accounts, shown once the participant has opted in. */
export function SdbPanel() {
  const { t } = useTranslation()
  const locale = getAppDateLocale()
  const optedIn = useElectionsStore((s) => s.investment.sdbOptedIn)

  if (!optedIn) {
    return (
      <CenterCard className="text-center">
        <h2 className="text-[16px] font-bold text-[#0B1533] dark:text-white">{t('portfolio.sdb.not_in_title')}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">{t('portfolio.sdb.not_in_body')}</p>
        <Link to="/enrollment/manage/roth-401k" className={cn(PILL_SECONDARY, 'mt-4 h-10 px-5 text-[14px]')}>{t('portfolio.sdb.opt_in')}</Link>
      </CenterCard>
    )
  }

  return (
    <CenterCard>
      <CenterCardHeader Icon={Briefcase} title={t('portfolio.sdb.title')} />
      <div className={TABLE_WRAP}>
        <table className="w-full min-w-[30rem] text-left text-sm">
          <thead className={TABLE_HEAD}>
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">{t('portfolio.sdb.col_number')}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{t('portfolio.sdb.col_type')}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{t('portfolio.sdb.col_updated_on')}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{t('portfolio.sdb.col_updated_through')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/10">
            {SDB_ACCOUNTS.map((a) => (
              <tr key={a.number}>
                <td className="px-3 py-2.5 tabular-nums text-gray-900 dark:text-white">{`••••••${a.number.slice(-4)}`}</td>
                <td className="px-3 py-2.5">{t(`portfolio.sdb.type_${a.type}`)}</td>
                <td className="px-3 py-2.5 tabular-nums">{new Date(`${a.updatedOn}T00:00:00`).toLocaleDateString(locale)}</td>
                <td className="px-3 py-2.5">{t(`portfolio.sdb.through_${a.updatedThrough}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t('portfolio.sample_note')}</p>
    </CenterCard>
  )
}

import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { cn } from '@/lib/cn'
import { DIVIDE, HEADING, MUTED_TEXT, RULE, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { usd } from '../txData'
import { CheckRow, Panel, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useRebalanceDraft } from './rebalanceDraft'

/** Fund, current, target and drift columns from tablet up; each row stacks on phones */
const GRID = 'sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_6rem_5.5rem] sm:items-center sm:gap-4'
const CELL_LABEL = cn('mb-1 text-[11px] font-medium sm:hidden', MUTED_TEXT)

/** Points off target with a sign, e.g. +1.9 or −2.9 */
const signed = (n: number) => {
  const r = Math.round(n * 10) / 10
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)}`
}

/** Over target reads amber, under reads blue, on target stays quiet */
const driftTone = (n: number) =>
  Math.abs(n) < 0.05 ? MUTED_TEXT : n > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-sky-700 dark:text-sky-300'

/** Step 1: each fund's share today against the target to return to, with the drift between them */
export default function RebalanceTarget() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, mix, targetTotal } = useRebalanceDraft()
  const ok = targetTotal === 100
  const pct = (value: number | string) => t('tx.rebalance.pct', { value })

  const setTarget = (ticker: string, raw: string) => {
    const n = Math.min(100, Number(raw.replace(/[^\d]/g, '').slice(0, 3)) || 0)
    set({ targets: { ...d.targets, [ticker]: n } })
  }

  return (
    <>
      <StepIntro title={t('tx.rebalance.target_title')} sub={t('tx.rebalance.target_sub')} />

      <Panel
        title={t('tx.rebalance.mix_title')}
        action={
          <button type="button" onClick={() => set({ targets: { ...mix.election } })} className={cn(TEXT_LINK, 'gap-1 text-[13px]')}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('tx.rebalance.reset')}
          </button>
        }
      >
        <div aria-hidden className={cn('hidden pb-2 text-[12px] font-medium', MUTED_TEXT, GRID)}>
          <span>{t('tx.rebalance.col_fund')}</span>
          <span className="text-right">{t('tx.rebalance.col_current')}</span>
          <span className="text-right">{t('tx.rebalance.col_target')}</span>
          <span className="text-right">{t('tx.rebalance.col_drift')}</span>
        </div>

        <ul className={cn('divide-y sm:border-t', DIVIDE, RULE)}>
          {mix.rows.map((r) => {
            const target = d.targets[r.ticker] ?? 0
            const drift = r.currentPct - target
            return (
              <li key={r.ticker} className={cn('py-3 first:pt-0 sm:first:pt-3', GRID)}>
                <div className="min-w-0">
                  <p className={cn('text-[14px] font-semibold leading-snug', HEADING)}>{r.fund.name}</p>
                  <p className={cn('text-[12px]', MUTED_TEXT)}>{r.ticker}</p>
                </div>
                <div className="mt-2.5 grid grid-cols-3 items-start gap-3 sm:contents">
                  <div className="sm:text-right">
                    <p aria-hidden className={CELL_LABEL}>
                      {t('tx.rebalance.col_current')}
                    </p>
                    <p className={cn('text-[14px] font-semibold tabular-nums', HEADING)}>{pct(r.currentPct.toFixed(1))}</p>
                    <p className={cn('text-[12px] tabular-nums', MUTED_TEXT)}>{usd(r.value)}</p>
                  </div>
                  <div className="sm:flex sm:justify-end">
                    <p aria-hidden className={CELL_LABEL}>
                      {t('tx.rebalance.col_target')}
                    </p>
                    <div className="flex h-10 w-full max-w-[6rem] items-center rounded-xl bg-white px-3 ring-1 ring-slate-200 transition-shadow focus-within:ring-2 focus-within:ring-primary dark:bg-white/5 dark:ring-white/15">
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={t('tx.rebalance.target_for', { fund: r.fund.name })}
                        value={String(target)}
                        onChange={(e) => setTarget(r.ticker, e.target.value)}
                        onFocus={(e) => e.target.select()}
                        className={cn('w-full min-w-0 !bg-transparent [html[data-theme=dark]_&]:!bg-transparent text-right text-[14px] font-semibold tabular-nums outline-none', HEADING)}
                      />
                      <span aria-hidden className={cn('pl-0.5 text-[13px]', MUTED_TEXT)}>
                        %
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p aria-hidden className={CELL_LABEL}>
                      {t('tx.rebalance.col_drift')}
                    </p>
                    <p className={cn('text-[13px] font-semibold tabular-nums', driftTone(drift))}>{t('tx.rebalance.pts', { value: signed(drift) })}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <div className={cn('flex items-baseline justify-between border-t pt-3', RULE, GRID)}>
          <span className={cn('text-[13px] font-semibold', HEADING)}>{t('tx.rebalance.total')}</span>
          <span className={cn('hidden text-right text-[13px] tabular-nums sm:block', MUTED_TEXT)}>{usd(mix.total)}</span>
          <span aria-live="polite" className={cn('text-right text-[14px] font-bold tabular-nums sm:pr-3', ok ? HEADING : 'text-red-600 dark:text-red-300')}>
            {pct(targetTotal)}
          </span>
          <span aria-hidden className="hidden sm:block" />
        </div>

        <div className={cn('mt-4 border-t pt-4', RULE)}>
          <CheckRow checked={d.autoRebalance} onChange={(autoRebalance) => set({ autoRebalance })}>
            {t('tx.rebalance.auto')}
          </CheckRow>
        </div>
      </Panel>

      <StepActions
        disabled={!ok}
        hint={ok ? null : t('tx.rebalance.total_hint', { total: targetTotal })}
        onNext={() => {
          set({ targets: d.targets, autoRebalance: d.autoRebalance })
          next()
        }}
      />
    </>
  )
}

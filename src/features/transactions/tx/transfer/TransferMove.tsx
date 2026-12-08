import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Plus, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { DIVIDE, HEADING, MUTED_TEXT, RULE } from '@/features/enrollment/enrollmentUi'
import { PLAN_FUNDS, fundByTicker } from '@/features/plan/planFunds'
import { nextMarketClose, txDate, usd } from '../txData'
import { FieldLabel, MoneyField, Note, Panel, Segmented, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { byClass, useTransferDraft, type AmountMode } from './transferDraft'
import { FundSelect, PercentInput, type FundGroup } from './transferParts'

/** Step 2: from which fund, to which fund and how much; or the new mix for future contributions */
export default function TransferMove() {
  const { d } = useTransferDraft()
  return d.kind === 'future' ? <MoveFuture /> : <MoveExisting />
}

function MoveExisting() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, holdings, fromHolding, amount, amountError, issue } = useTransferDraft()
  const pctId = useId()
  const fromValue = fromHolding?.value ?? 0
  const heldValue = (ticker: string) => holdings.find((h) => h.ticker === ticker)?.value

  const fromGroups: FundGroup[] = byClass(holdings, (h) => h.fund, t).map((g) => ({
    label: g.label,
    options: g.items.map((h) => ({ value: h.ticker, label: `${h.fund.name} · ${usd(h.value)}` })),
  }))
  const toGroups: FundGroup[] = byClass(
    PLAN_FUNDS.filter((f) => f.ticker !== d.from),
    (f) => f,
    t,
  ).map((g) => ({
    label: g.label,
    options: g.items.map((f) => {
      const v = heldValue(f.ticker)
      return { value: f.ticker, label: v ? `${f.name} · ${usd(v)}` : f.name }
    }),
  }))
  const toValue = d.to ? heldValue(d.to) : undefined

  // Picking the To fund as From swaps the two
  const setFrom = (from: string) => set({ from, ...(from === d.to ? { to: d.from } : {}) })

  return (
    <>
      <StepIntro title={t('tx.transfer.move_title')} sub={t('tx.transfer.move_sub')} />

      <Panel>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <FundSelect
            label={t('tx.transfer.from')}
            value={d.from}
            onChange={setFrom}
            groups={fromGroups}
            detail={t('tx.transfer.in_fund', { amount: usd(fromValue, true) })}
          />
          <ArrowRight aria-hidden className="mt-[42px] hidden h-5 w-5 text-primary dark:text-blue-300 sm:block" />
          <FundSelect
            label={t('tx.transfer.to')}
            value={d.to}
            onChange={(to) => set({ to })}
            groups={toGroups}
            placeholder={t('tx.transfer.choose_fund')}
            detail={d.to ? (toValue ? t('tx.transfer.in_fund', { amount: usd(toValue, true) }) : t('tx.transfer.not_held')) : undefined}
          />
        </div>

        <div className={cn('mt-6 border-t pt-6', RULE)}>
          <Segmented<AmountMode>
            label={t('tx.transfer.how_much')}
            value={d.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { value: 'dollars', label: t('tx.transfer.mode_dollars') },
              { value: 'percent', label: t('tx.transfer.mode_percent') },
              { value: 'all', label: t('tx.transfer.mode_all') },
            ]}
          />

          <div className="mt-5">
            {d.mode === 'dollars' && (
              <MoneyField
                label={t('tx.transfer.amount')}
                value={d.dollars}
                onChange={(dollars) => set({ dollars })}
                hint={t('tx.transfer.up_to', { max: usd(fromValue, true) })}
                error={amountError ? t(amountError.key, amountError.params) : null}
              />
            )}
            {d.mode === 'percent' && (
              <div>
                <FieldLabel htmlFor={pctId}>{t('tx.transfer.percent')}</FieldLabel>
                <PercentInput id={pctId} big value={d.percent} onChange={(percent) => set({ percent })} describedBy={`${pctId}-hint`} />
                <p id={`${pctId}-hint`} className={cn('mt-1.5 text-[12px]', MUTED_TEXT)}>
                  {t('tx.transfer.percent_of', { amount: usd(amount, true), balance: usd(fromValue, true) })}
                </p>
              </div>
            )}
            {d.mode === 'all' && (
              <div>
                <p className={cn('text-[13px] font-semibold', HEADING)}>{t('tx.transfer.amount')}</p>
                <p className={cn('mt-1 text-[24px] font-bold leading-tight tabular-nums', HEADING)}>{usd(fromValue, true)}</p>
                <p className={cn('mt-1.5 text-[12px]', MUTED_TEXT)}>{t('tx.transfer.all_of', { fund: fromHolding?.fund.name ?? '' })}</p>
              </div>
            )}
          </div>

          <Note className="mt-5">{t('tx.transfer.market_close', { date: txDate(nextMarketClose()) })}</Note>
        </div>
      </Panel>

      <StepActions
        disabled={!!issue}
        hint={issue ? t(issue.key, issue.params) : null}
        onNext={() => {
          set({ from: d.from, to: d.to, mode: d.mode })
          next()
        }}
      />
    </>
  )
}

function MoveFuture() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, investment, currentMix, total, issue } = useTransferDraft()
  const tickers = Object.keys(d.mix)

  const setPct = (ticker: string, pct: number) => set({ mix: { ...d.mix, [ticker]: pct } })
  const remove = (ticker: string) => set({ mix: Object.fromEntries(Object.entries(d.mix).filter(([tk]) => tk !== ticker)) })
  const add = (ticker: string) => set({ mix: { ...d.mix, [ticker]: 0 } })

  const addGroups: FundGroup[] = byClass(
    PLAN_FUNDS.filter((f) => !(f.ticker in d.mix)),
    (f) => f,
    t,
  ).map((g) => ({ label: g.label, options: g.items.map((f) => ({ value: f.ticker, label: f.name })) }))

  return (
    <>
      <StepIntro title={t('tx.transfer.mix_title')} sub={t('tx.transfer.mix_sub')} />

      <Panel>
        <ul className={cn('divide-y', DIVIDE)}>
          {tickers.map((tk) => {
            const name = fundByTicker(tk)?.name ?? tk
            const now = currentMix[tk]
            return (
              <li key={tk} className="flex items-center gap-3 py-3 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[14px] font-semibold', HEADING)}>{name}</p>
                  <p className={cn('text-[12px]', MUTED_TEXT)}>{now ? t('tx.transfer.now_pct', { pct: now }) : t('tx.transfer.new_fund')}</p>
                </div>
                <PercentInput value={d.mix[tk]} onChange={(v) => setPct(tk, v)} ariaLabel={t('tx.transfer.pct_for', { fund: name })} />
                <button
                  type="button"
                  onClick={() => remove(tk)}
                  aria-label={t('tx.transfer.remove', { fund: name })}
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/70 dark:hover:bg-white/10',
                    MUTED_TEXT,
                  )}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>

        <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t pt-4', RULE, tickers.length > 0 && 'mt-3')}>
          {addGroups.length > 0 ? (
            <div className="w-full sm:w-72">
              <FundSelect
                small
                hideLabel
                label={t('tx.transfer.add_fund')}
                value=""
                onChange={add}
                groups={addGroups}
                placeholder={t('tx.transfer.add_fund')}
                icon={<Plus className="h-4 w-4" />}
              />
            </div>
          ) : (
            <span />
          )}
          <p role="status" className="flex items-baseline gap-2">
            <span className={cn('text-[13px]', MUTED_TEXT)}>{t('tx.transfer.total')}</span>
            <span className={cn('text-[16px] font-bold tabular-nums', total === 100 ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300')}>
              {t('tx.transfer.pct', { pct: total })}
            </span>
          </p>
        </div>

        <div className="mt-5 space-y-2">
          <Note>{t('tx.transfer.future_note')}</Note>
          {!investment.applyAllSources && <Note>{t('tx.transfer.one_mix')}</Note>}
        </div>
      </Panel>

      <StepActions
        disabled={!!issue}
        hint={issue ? t(issue.key, issue.params) : null}
        onNext={() => {
          set({ mix: d.mix })
          next()
        }}
      />
    </>
  )
}

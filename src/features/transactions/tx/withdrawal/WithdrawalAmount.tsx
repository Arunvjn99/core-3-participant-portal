import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ON_FILE, PAYOUT_DAYS, WITHDRAWAL_RULES, taxablePctFor, usd } from '../txData'
import { ChoiceCard, ChoiceGroup, MoneyField, Note, Panel, Rows, Segmented, StepActions, StepColumns, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { ageText, useWithdrawalDraft, type WithdrawalDraft } from './withdrawalDraft'

/** Step 2: how much, as the amount taken out or the amount received, the taxes withheld, and how it is paid */
export default function WithdrawalAmount() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set, option, limits, gross, taxes } = useWithdrawalDraft()

  if (!option) return <Navigate to="/transactions/withdrawal" replace />

  const kind = option.kind
  const taxablePct = taxablePctFor(kind)
  const isNet = d.entry === 'net'
  const typed = isNet ? d.net : d.amount
  const lo = isNet ? limits.netMin : limits.min
  const hi = isNet ? limits.netMax : limits.max
  const error =
    typed < lo
      ? t(isNet ? 'tx.withdrawal.min_net' : 'tx.withdrawal.min_gross', { min: usd(lo) })
      : typed > hi
        ? t(isNet ? 'tx.withdrawal.max_net' : 'tx.withdrawal.max_gross', { max: usd(hi) })
        : null
  const address = `${ON_FILE.address.line1}, ${ON_FILE.address.city}, ${ON_FILE.address.state} ${ON_FILE.address.zip}`

  // Switching keeps the same money: the new field starts from the figure the other one gives
  const setEntry = (entry: WithdrawalDraft['entry']) =>
    set(entry === 'net' ? { entry, net: Math.floor(taxes.net) } : { entry, amount: gross })

  return (
    <>
      <StepIntro title={t('tx.withdrawal.amount_title')} sub={t('tx.withdrawal.amount_sub')} />

      <StepColumns
        aside={
          <Panel title={t('tx.withdrawal.receive_title')}>
            <Rows
              rows={[
                { label: t('tx.withdrawal.row_amount'), value: usd(gross, true) },
                {
                  label: t('tx.withdrawal.row_federal', { pct: WITHDRAWAL_RULES.federalPct[kind] }),
                  value: `−${usd(taxes.federal, true)}`,
                },
                { label: t('tx.withdrawal.row_state', { pct: WITHDRAWAL_RULES.statePct }), value: `−${usd(taxes.state, true)}` },
                { label: t('tx.withdrawal.row_receive'), value: usd(taxes.net, true), strong: true },
              ]}
            />
            {taxablePct < 100 && <Note className="mt-4">{t('tx.withdrawal.taxable_note', { pct: Math.round(taxablePct) })}</Note>}
            {taxes.penalty > 0 && (
              <Note tone="warn" className="mt-4">
                {t('tx.withdrawal.penalty_note', {
                  age: ageText(WITHDRAWAL_RULES.earlyPenaltyAge),
                  pct: WITHDRAWAL_RULES.earlyPenaltyPct,
                  penalty: usd(taxes.penalty, true),
                })}
              </Note>
            )}
          </Panel>
        }
        actions={
          <StepActions
            disabled={!!error}
            hint={error}
            onNext={() => {
              set({ entry: d.entry, amount: gross, net: d.net, method: d.method })
              next()
            }}
          />
        }
      >
        <Panel>
          <Segmented<WithdrawalDraft['entry']>
            label={t('tx.withdrawal.entry')}
            value={d.entry}
            onChange={setEntry}
            options={[
              { value: 'gross', label: t('tx.withdrawal.entry_gross') },
              { value: 'net', label: t('tx.withdrawal.entry_net') },
            ]}
          />
          <div className="mt-5">
            <MoneyField
              big
              label={isNet ? t('tx.withdrawal.field_net') : t('tx.withdrawal.field_gross')}
              value={typed}
              onChange={(v) => set(isNet ? { net: v } : { amount: v })}
              min={lo}
              max={hi}
              error={typed ? error : null}
            />
          </div>
        </Panel>

        <Panel>
          <ChoiceGroup label={t('tx.withdrawal.get_money')} value={d.method} onValueChange={(method) => set({ method })}>
            <ChoiceCard
              value="eft"
              title={t('tx.common.eft')}
              desc={t('tx.common.eft_desc', { bank: ON_FILE.bank.name, last4: ON_FILE.bank.last4 })}
              aside={t('tx.common.business_days', { days: PAYOUT_DAYS.eft })}
            />
            <ChoiceCard
              value="check"
              title={t('tx.common.check')}
              desc={t('tx.common.check_desc', { address })}
              aside={t('tx.common.business_days', { days: PAYOUT_DAYS.check })}
            />
          </ChoiceGroup>
        </Panel>
      </StepColumns>
    </>
  )
}

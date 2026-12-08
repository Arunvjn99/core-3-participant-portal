import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BODY_TEXT, HEADING, MUTED_TEXT, RULE, TEXT_LINK } from '@/features/enrollment/enrollmentUi'
import { ROLLOVER_PAYEE, TX_PLAN } from '../txData'
import { ChoiceCard, ChoiceGroup, FileDrop, Note, Panel, Rows, StepActions, StepIntro } from '../ui'
import { useTxStep } from '../txStep'
import { useRolloverDraft, useRolloverPayee, type RolloverVia } from './rolloverDraft'

const VIAS: RolloverVia[] = ['provider', 'check']

/** Step 3: the old provider sends it (with exactly what to tell them), or photos of a check already in hand */
export default function RolloverSend() {
  const { t } = useTranslation()
  const { next } = useTxStep()
  const { d, set } = useRolloverDraft()
  const payee = useRolloverPayee()
  const hint = d.via === 'check' && !(d.checkFront && d.checkBack) ? t('tx.rollover.check_missing') : null

  const tell = [
    { label: t('tx.rollover.pay_to'), lines: [payee] },
    { label: t('tx.rollover.plan_name'), lines: [TX_PLAN.name] },
    { label: t('tx.rollover.plan_number'), lines: [TX_PLAN.planId] },
    { label: t('tx.rollover.mail_to'), lines: ROLLOVER_PAYEE.mailTo },
  ]

  return (
    <>
      <StepIntro title={t('tx.rollover.send_title')} sub={t('tx.rollover.send_sub')} />

      <Panel>
        <ChoiceGroup label={t('tx.rollover.send_label')} className="sm:grid-cols-2">
          {VIAS.map((via) => (
            <ChoiceCard
              key={via}
              selected={d.via === via}
              onSelect={() => set({ via })}
              title={t(`tx.rollover.via.${via}`)}
              desc={t(`tx.rollover.via_desc.${via}`)}
            />
          ))}
        </ChoiceGroup>

        <div className={cn('mt-6 border-t pt-6', RULE)}>
          {d.via === 'provider' ? (
            <>
              <p className={cn('text-[14px] font-semibold', HEADING)}>{t('tx.rollover.tell_title')}</p>
              <p className={cn('mt-0.5 text-[13px]', BODY_TEXT)}>
                {t('tx.rollover.tell_sub', { provider: d.provider.trim() || t('tx.rollover.old_provider') })}
              </p>
              <div className="mt-4">
                <Rows
                  stack
                  rows={tell.map((r) => ({
                    label: r.label,
                    value: (
                      <span className="flex items-baseline justify-between gap-3 sm:inline-flex sm:justify-end">
                        <span className="min-w-0 break-words">
                          {r.lines.map((line) => (
                            <span key={line} className="block">
                              {line}
                            </span>
                          ))}
                        </span>
                        <CopyText text={r.lines.join('\n')} item={r.label} />
                      </span>
                    ),
                  }))}
                />
              </div>
            </>
          ) : (
            <>
              <p className={cn('mb-4 text-[14px] font-semibold', HEADING)}>{t('tx.rollover.check_title')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <FileDrop
                  capture
                  label={t('tx.rollover.check_front')}
                  hint={t('tx.rollover.photo_hint')}
                  fileName={d.checkFront}
                  onFile={(checkFront) => set({ checkFront })}
                />
                <FileDrop
                  capture
                  label={t('tx.rollover.check_back')}
                  hint={t('tx.rollover.photo_hint')}
                  fileName={d.checkBack}
                  onFile={(checkBack) => set({ checkBack })}
                />
              </div>
              <Note className="mt-4">{t('tx.rollover.check_note')}</Note>
            </>
          )}
        </div>
      </Panel>

      <Panel className="mt-4" title={t('tx.rollover.statement_title')} action={<span className={cn('text-[12px]', MUTED_TEXT)}>{t('tx.rollover.optional')}</span>}>
        <p className={cn('mb-4 text-[13px]', BODY_TEXT)}>{t('tx.rollover.statement_desc')}</p>
        <FileDrop label={t('tx.rollover.statement_upload')} fileName={d.statementFile} onFile={(statementFile) => set({ statementFile })} />
      </Panel>

      <StepActions
        disabled={!!hint}
        hint={hint}
        onNext={() => {
          set({ via: d.via })
          next()
        }}
      />
    </>
  )
}

/** A small Copy text button that says Copied for a moment */
function CopyText({ text, item }: { text: string; item: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(id)
  }, [copied])

  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}
      aria-label={copied ? t('tx.common.copied') : t('tx.rollover.copy_item', { item })}
      className={cn(TEXT_LINK, 'shrink-0 gap-1 text-[12px]')}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? t('tx.common.copied') : t('tx.common.copy')}
    </button>
  )
}

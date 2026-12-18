import './wiring'
import { useAIStore } from '@/core/store/aiStore'
import { SCENARIOS, type ScenarioId } from './scenarios'
import { setOpenLoanFromChat, useAssistant, type Task } from './assistantStore'

/**
 * Opens the assistant for a task, each in its own full-screen workspace: the Loan Assistant or the Withdrawal
 * Assistant. From the choice that "Take a Loan" and "Start a Withdrawal" open, or from `?assist=loan|withdrawal` (with
 * `&demo=<scenario>` for a demo scenario) on the Loans & Withdrawals page.
 */
export function openAssistant(task: Task, demo?: string | null) {
  const s = useAssistant.getState()
  if (demo && (SCENARIOS as string[]).includes(demo) && s.scenarioId !== demo) s.setScenario(demo as ScenarioId)
  useAIStore.getState().closeChat()
  if (task === 'loan') {
    useAssistant.getState().closeWithdrawal()
    void useAssistant.getState().openLoan()
    return
  }
  useAssistant.getState().openWithdrawal()
}

// Picking the loan from the withdrawal conversation leaves it for the loan workspace
setOpenLoanFromChat(() => openAssistant('loan'))

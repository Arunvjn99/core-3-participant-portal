import './wiring'
import { useAIStore } from '@/core/store/aiStore'
import { SCENARIOS, type ScenarioId } from './scenarios'
import { useAssistant, type Task } from './assistantStore'

/**
 * Opens Ask CORE AI with a loan or withdrawal conversation loaded: from the Loan and Withdrawal cards, or from
 * `?assist=loan|withdrawal` (with `&demo=<scenario>` for a demo scenario) on the Loans & Withdrawals tab.
 */
export function openAssistant(task: Task, demo?: string | null) {
  const s = useAssistant.getState()
  if (demo && (SCENARIOS as string[]).includes(demo) && s.scenarioId !== demo) s.setScenario(demo as ScenarioId)
  useAssistant.getState().setTask(task)
  useAIStore.getState().openTaskChat()
}

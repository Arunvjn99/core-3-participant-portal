import { create } from 'zustand'
import type { Task } from './assistantStore'

/**
 * Whether "How Would You Like to Continue?" is open, and for which task. "Take a Loan" and "Start a Withdrawal" open
 * it from anywhere in the portal; it creates nothing by itself.
 */
export const useLoanChoice = create<{ open: boolean; task: Task; show: (task: Task) => void; hide: () => void }>((set) => ({
  open: false,
  task: 'loan',
  show: (task) => set({ open: true, task }),
  hide: () => set({ open: false }),
}))

/** "Take a Loan": asks how the participant would like to continue */
export const openLoanChoice = () => useLoanChoice.getState().show('loan')

/** "Start a Withdrawal": the same question, for a withdrawal */
export const openWithdrawalChoice = () => useLoanChoice.getState().show('withdrawal')

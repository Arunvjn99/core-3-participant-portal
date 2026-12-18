import { setRecordSource, useAssistant } from './assistantStore'
import { setWdRecordSource, useWithdrawal } from './withdrawalStore'
import { readParticipantRecord } from './services/participant'
import { allRequests, setTiming } from './services/requestService'

// In the app the participant's record comes from the portal's own stores (tests use a fixture instead)
setRecordSource(readParticipantRecord)
setWdRecordSource(readParticipantRecord)

// A handle for browser tests, in development builds only
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__loanAssist = { requests: allRequests, state: () => useAssistant.getState(), wd: () => useWithdrawal.getState().wd, setTiming }
}

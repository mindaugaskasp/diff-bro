import type { RunRefusal } from '../Domain/Invocation/runPlan'

export interface StartRefusal {
  readonly code: RunRefusal
  // Why a curl snippet is not one curl command, in words.
  readonly message?: string
}

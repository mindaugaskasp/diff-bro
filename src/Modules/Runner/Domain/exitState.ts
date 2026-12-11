import type { RunState } from './RunState'

// A run the user stopped did not fail; any other end but a clean exit did.
export function exitState(reason: string, code: number | null | undefined): RunState['state'] {
  if (reason === 'stopped') return 'stopped'
  return reason === 'exit' && code === 0 ? 'finished' : 'failed'
}

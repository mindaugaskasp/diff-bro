import type { Detail } from './Detail'
import { lineScope } from './lineScope'
import type { RunState } from './RunState'

type Ended = Pick<RunState, 'reason' | 'code' | 'ms' | 'stopAfterMinutes'>
type Shown = Ended & Pick<RunState, 'state' | 'firstLine' | 'lastLine'>

const SCOPE_KEYS = {
  one: 'runner.pane.line',
  upTo: 'runner.pane.upToLine',
  span: 'runner.pane.lines'
}

const REASON_KEYS: ReadonlyMap<string, string> = new Map([
  ['output-limit', 'runner.pane.outputLimit'],
  ['spawn-error', 'runner.pane.couldNotStart']
])

function reasonDetail({ reason, code, stopAfterMinutes }: Ended): Detail[] {
  if (reason === 'exit') return [{ key: 'runner.pane.exit', params: { code } }]
  if (reason === 'timeout') {
    return [{ key: 'runner.pane.timeout', params: { minutes: stopAfterMinutes } }]
  }
  const key = REASON_KEYS.get(reason ?? '')
  return key === undefined ? [] : [{ key }]
}

function outcomeDetails(run: Ended): Detail[] {
  const took = run.ms === undefined ? [] : [{ key: 'runner.pane.ms', params: { ms: run.ms } }]
  return [...reasonDetail(run), ...took]
}

// The pane header's words after the version: which lines ran, then the seconds
// so far or how it ended.
export function runDetails(run: Shown, elapsedSeconds = 0): Detail[] {
  const { firstLine, lastLine } = run
  const hasScope = firstLine !== null && lastLine !== null && lastLine > 0
  const scope = hasScope ? [lineScope(SCOPE_KEYS, { firstLine, lastLine })] : []
  if (run.state !== 'running') return [...scope, ...outcomeDetails(run)]
  return [...scope, { key: 'runner.pane.seconds', params: { seconds: elapsedSeconds } }]
}

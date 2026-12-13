import type { Detail } from './Detail'
import type { LineRange } from '../Line/LineRange'
import { lineScope } from './lineScope'

const KEYS = { one: 'runner.runLine', upTo: 'runner.runUpToLine', span: 'runner.runLines' }

export function runButtonLabel(range: LineRange): Detail {
  return lineScope(KEYS, range)
}

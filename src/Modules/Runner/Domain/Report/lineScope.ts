import type { Detail } from './Detail'
import type { LineRange } from '../Line/LineRange'

export interface ScopeKeys {
  readonly one: string
  readonly upTo: string
  readonly span: string
}

// One line, everything up to a line, or a span of lines.
export function lineScope(keys: ScopeKeys, { firstLine, lastLine }: LineRange): Required<Detail> {
  if (firstLine === lastLine) return { key: keys.one, params: { n: lastLine } }
  if (firstLine === 1) return { key: keys.upTo, params: { n: lastLine } }
  return { key: keys.span, params: { from: firstLine, to: lastLine } }
}

import { lineOf } from './lineOf'
import type { Span } from './Span'

type Sided = Readonly<Record<'ours' | 'theirs', readonly string[]>>

// Where each region's lines sit in a side pane, searched onward from the
// region before it so two identical regions do not both find the first. Null
// for a region the side does not hold: it deleted those lines.
export function sideSpans(
  ...[text, regions, side]: [string, readonly Sided[], 'ours' | 'theirs']
): (Span | null)[] {
  let cursor = 1
  return regions.map((region) => {
    const lines = region[side]
    const line = lineOf(text, lines, cursor)
    if (line === null) return null
    cursor = line + lines.length
    return { line, count: lines.length }
  })
}

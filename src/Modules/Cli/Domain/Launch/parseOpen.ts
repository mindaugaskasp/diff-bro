import type { Launch } from './Command'
import { parseCompare } from './parseCompare'
import { pathsIn } from './pathsIn'
import type { Reading } from './Reading'
import { sideOf } from './sideOf'

// No path raises what is already there; one path opens as "Open with" does.
export function parseOpen(words: readonly string[], reading: Reading): Launch {
  const [path, ...more] = pathsIn(words)
  if (path === undefined) return { command: { name: 'raise' }, error: null }
  if (more.length > 0) return { command: null, error: 'open takes one file — try compare.' }
  const side = sideOf(path, reading)
  // A revision has no file to open as a snippet, so it stays a comparison.
  if (typeof side !== 'string') return parseCompare([path], reading)
  return { command: { name: 'open-with', files: [side] }, error: null }
}

import type { Launch } from './Command'
import { pathsIn } from './pathsIn'
import type { Reading } from './Reading'

// A backup nowhere is not a default: the destination is always named.
export function parseBackup(words: readonly string[], reading: Reading): Launch {
  const [path, ...more] = pathsIn(words)
  if (path === undefined) return { command: null, error: 'backup needs a path to write to.' }
  if (more.length > 0) return { command: null, error: 'backup takes one path.' }
  return { command: { name: 'backup', path: reading.resolve(path) }, error: null }
}

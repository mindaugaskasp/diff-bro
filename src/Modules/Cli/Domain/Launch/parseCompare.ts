import type { Launch } from './Command'
import { pathsIn } from './pathsIn'
import type { Reading } from './Reading'
import { sideOf } from './sideOf'

// A difftool launch compares git's own copies, so it is marked as throwaway.
export function parseCompare(
  words: readonly string[],
  reading: Reading,
  isThrowaway = false
): Launch {
  const paths = pathsIn(words)
  if (paths.length === 0) return { command: null, error: 'compare needs a file path.' }
  if (paths.length > 2) return { command: null, error: 'compare takes at most two files.' }
  const files = paths.map((path) => sideOf(path, reading))
  return { command: { name: 'compare', files, transient: isThrowaway }, error: null }
}

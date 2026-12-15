import type { Launch } from './Command'
import { pathsIn } from './pathsIn'
import type { Reading } from './Reading'

// git hands a mergetool LOCAL REMOTE MERGED BASE, in that order. MERGED is the
// file in the repository, the one this run may write back.
export function parseMerge(words: readonly string[], reading: Reading): Launch {
  const [local, remote, merged] = pathsIn(words).map((path) => reading.resolve(path))
  if (local === undefined || remote === undefined || merged === undefined) {
    return { command: null, error: 'mergetool needs LOCAL REMOTE MERGED.' }
  }
  return { command: { name: 'merge', local, remote, merged }, error: null }
}

import type { Side } from './Command'
import type { Reading } from './Reading'

// A side is a path to resolve against the shell that asked, or a revision pair.
export function sideOf(word: string, reading: Reading): Side {
  return reading.splitRevision(word) ?? reading.resolve(word)
}

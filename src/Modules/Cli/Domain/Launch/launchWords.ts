import { isPathWord } from './isPathWord'
import { isSwitch } from './isSwitch'
import { stringsOf } from './stringsOf'

// The words a user typed: packaged argv is [exe, ...words], a dev run is
// [electron, entry, ...words], and switches can appear anywhere.
export function launchWords(argv: unknown): string[] {
  const words = stringsOf(argv).filter((word) => !isSwitch(word))
  const entry = words[1]
  // At most one entry path may follow the binary.
  const start = entry !== undefined && isPathWord(entry) ? 2 : 1
  return words.slice(start)
}

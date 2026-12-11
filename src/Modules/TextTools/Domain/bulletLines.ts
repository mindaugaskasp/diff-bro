import { mapLines } from './mapLines'
import type { TextSelection } from './TextSelection'

const isBlank = (line: string): boolean => line.trim() === ''

// A marker on every line that is not blank, or off every one when all carry it.
export function bulletLines(selection: TextSelection, marker: string): TextSelection {
  const token = `${marker} `
  const filled = selection
    .wholeLines()
    .picked.split('\n')
    .filter((line) => !isBlank(line))
  const isMarked = filled.length > 0 && filled.every((line) => line.startsWith(token))
  return mapLines(selection, (line) => {
    if (isBlank(line)) return line
    return isMarked ? line.slice(token.length) : token + line
  })
}

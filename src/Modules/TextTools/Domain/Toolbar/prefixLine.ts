import type { TextSelection } from './TextSelection'

// A leading marker on the selection's lines. It replaces any marker of its kind
// already there, and comes off when it is the one already there.
export function prefixLine(
  selection: TextSelection,
  marker: string,
  existing: RegExp
): TextSelection {
  const lines = selection.wholeLines()
  const bare = lines.picked.replace(existing, '')
  return lines.rewrite(lines.picked.startsWith(`${marker} `) ? bare : `${marker} ${bare}`)
}

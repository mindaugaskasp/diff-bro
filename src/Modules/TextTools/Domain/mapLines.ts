import type { TextSelection } from './TextSelection'

// Every line the selection touches, changed, with the whole block left selected.
export function mapLines(
  selection: TextSelection,
  change: (line: string) => string
): TextSelection {
  const lines = selection.wholeLines()
  return lines.rewrite(
    lines.picked
      .split('\n')
      .map((line) => change(line))
      .join('\n')
  )
}

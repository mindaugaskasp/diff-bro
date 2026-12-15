import type { FormatOutcome } from './FormatOutcome'
import { entryAtCaret } from './entryAtCaret'

// One level in or out, and never out past the first.
export function nestListItem(root: Element, step: 1 | -1): FormatOutcome {
  const entry = entryAtCaret(root)
  if (!entry) return 'declined'
  const depth = Math.max(1, Number(entry.getAttribute('data-depth')) || 1) + step
  if (depth < 1) return 'declined'
  entry.setAttribute('data-depth', String(depth))
  return 'formatted'
}

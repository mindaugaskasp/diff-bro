import { dividerAt } from './dividerAt'
import { MIN_PANE } from './minPane'

// Three readable panes out of any two fractions, however they were kept.
export function readableSplit(ours: number, merged: number): { ours: number; merged: number } {
  const first = Math.min(Math.max(ours, MIN_PANE), 1 - 2 * MIN_PANE)
  return { ours: first, merged: dividerAt(1 - first, merged) }
}

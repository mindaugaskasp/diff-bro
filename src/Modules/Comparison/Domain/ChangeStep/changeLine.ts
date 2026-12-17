import type { LineChange } from '../Toolbar/diffLineStats'

// Lines removed above the first line start at 0, where no cursor can stand.
export function changeLine(change: LineChange): number {
  return Math.max(1, change.modifiedStartLineNumber)
}

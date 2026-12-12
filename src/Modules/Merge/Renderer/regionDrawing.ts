import type { Drawing } from './Decoration'
import type { RulerColors } from './rulerColors'

function classOf(isResolved: boolean, isCurrent: boolean): string {
  if (isResolved) return 'merge-region resolved'
  return isCurrent ? 'merge-region current' : 'merge-region'
}

// A region in the result: still to decide, settled, or the one being worked
// on.
export function regionDrawing(
  ...[isResolved, isCurrent, colors]: [boolean, boolean, RulerColors]
): Drawing {
  return {
    isWholeLine: true,
    className: classOf(isResolved, isCurrent),
    edgeClassName: isResolved ? 'merge-region-done' : 'merge-region-edge',
    rulerColor: isResolved ? colors.done : colors.open
  }
}

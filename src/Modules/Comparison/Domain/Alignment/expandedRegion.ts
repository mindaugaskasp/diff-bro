import type { AlignmentBudget } from './AlignmentBudget'
import type { AlignmentPart } from './AlignmentPart'
import { plannedMiddle } from './plannedMiddle'
import type { Sides } from './Sides'
import { trimmedRegion } from './trimmedRegion'
import type { Region } from './Region'

// One region as its equal head, its planned middle and its equal tail.
export function expandedRegion(
  ...[sides, region, budget]: [Sides, Region, AlignmentBudget]
): AlignmentPart[] {
  const { head, tail, region: middle } = trimmedRegion(sides.isSame, region)
  const { leftStart, rightStart } = region
  const before: AlignmentPart[] =
    head > 0 ? [{ kind: 'same', leftStart, rightStart, count: head }] : []
  const after: AlignmentPart[] =
    tail > 0
      ? [{ kind: 'same', leftStart: middle.leftEnd, rightStart: middle.rightEnd, count: tail }]
      : []
  return [...before, ...plannedMiddle(sides, middle, budget), ...after]
}

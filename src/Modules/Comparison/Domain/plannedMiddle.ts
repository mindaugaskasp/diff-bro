import type { AlignmentBudget } from './AlignmentBudget'
import type { AlignmentPart, Region } from './AlignmentPart'
import { anchorPairs } from './anchorPairs'
import { anchorSplit } from './anchorSplit'
import { lcsParts } from './lcsParts'
import { longestIncreasing } from './longestIncreasing'
import type { Sides } from './Sides'

const countsOf = (region: Region): [number, number] => [
  region.leftEnd - region.leftStart,
  region.rightEnd - region.rightStart
]

// The region as one differing run, or nothing when it holds no line.
function wholeRun(region: Region): AlignmentPart[] {
  const [leftCount, rightCount] = countsOf(region)
  const { leftStart, rightStart } = region
  const isEmpty = leftCount === 0 && rightCount === 0
  return isEmpty ? [] : [{ kind: 'diff', leftStart, leftCount, rightStart, rightCount }]
}

// The region as anchors cut it, or null when it has none or they would cost
// more runs than are left.
function anchoredParts(
  ...[sides, region, affordable]: [Sides, Region, number]
): AlignmentPart[] | null {
  const pairs = anchorPairs(sides, region)
  const chosen = longestIncreasing(pairs)
  const isWorthIt = chosen.length > 0 && 2 * chosen.length + 1 <= affordable
  return isWorthIt ? anchorSplit({ pairs, chosen }, region) : null
}

// A region whose ends no longer match, aligned as well as can be afforded.
// Exact wherever it fits: anchoring makes a hopeless region tractable, it
// does not align it better, so it is the fallback and never the first
// choice. A region that is neither is one differing run, aligned by row,
// which is what a diff already means.
export function plannedMiddle(
  ...[sides, region, budget]: [Sides, Region, AlignmentBudget]
): AlignmentPart[] {
  const [leftCount, rightCount] = countsOf(region)
  if (leftCount === 0 || rightCount === 0) return wholeRun(region)
  const affordable = budget.runsLeft()
  const cost = { cells: leftCount * rightCount, runs: leftCount + rightCount }
  if (cost.cells <= budget.lcsCells && cost.runs <= affordable)
    return lcsParts(sides.isSame, region)
  const anchored = anchoredParts(sides, region, affordable)
  if (anchored) return anchored
  Object.assign(budget, { isApproximate: true })
  return wholeRun(region)
}

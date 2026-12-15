import { absorbRun } from './absorbRun'
import type { AlignmentBudget } from './AlignmentBudget'
import type { AlignmentPart, Run } from './AlignmentPart'
import type { DigestSide } from '../LineIndex/DigestSide'
import { expandedRegion } from './expandedRegion'
import { lineMatcher } from './lineMatcher'
import { packedRuns } from './packedRuns'

// Four million cells is sixteen megabytes: the most worth spending on one
// region.
const DEFAULT_LCS_CELLS = 4_000_000
// Runs, not lines. Past this the regions left are said whole and not cut
// further, so a pathological file cannot grow the plan without bound.
const DEFAULT_MAX_RUNS = 200_000

export interface Alignment {
  readonly runs: Int32Array<ArrayBuffer>
  readonly additions: number
  readonly deletions: number
  readonly isApproximate: boolean
}

export interface AlignmentLimits {
  readonly lcsBudget?: number
  readonly maxRuns?: number
}

const countOf = (runs: readonly Run[], side: 'leftCount' | 'rightCount'): number =>
  runs.reduce((total, run) => total + (run.kind === 'diff' ? run[side] : 0), 0)

// Aligns two files by their lines' digests and not their text. A full table
// over two million-line files is terabytes; over digests, with patience
// anchors where the exact table does not fit, it is ordinary work.
export function diffDigests(
  ...[left, right, limits = {}]: [DigestSide, DigestSide, AlignmentLimits?]
): Alignment {
  const sides = { left, right, isSame: lineMatcher(left, right) }
  const runs: Run[] = []
  const stack: AlignmentPart[] = [
    { kind: 'region', leftStart: 0, leftEnd: left.count, rightStart: 0, rightEnd: right.count }
  ]
  const maxRuns = limits.maxRuns ?? DEFAULT_MAX_RUNS
  const budget: AlignmentBudget = {
    lcsCells: limits.lcsBudget ?? DEFAULT_LCS_CELLS,
    runsLeft: () => maxRuns - runs.length - stack.length,
    isApproximate: false
  }
  for (let part = stack.pop(); part; part = stack.pop()) {
    if (part.kind === 'region') stack.push(...expandedRegion(sides, part, budget).toReversed())
    else absorbRun(runs, part)
  }
  return {
    runs: packedRuns(runs),
    additions: countOf(runs, 'rightCount'),
    deletions: countOf(runs, 'leftCount'),
    isApproximate: budget.isApproximate
  }
}

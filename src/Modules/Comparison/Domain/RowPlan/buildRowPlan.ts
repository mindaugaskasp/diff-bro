import type { RowPlan } from './RowPlan'
import { runAt } from './runAt'

function packedOf(runs: unknown): Int32Array {
  if (runs instanceof Int32Array) return runs
  return Array.isArray(runs) ? Int32Array.from(runs) : new Int32Array(0)
}

// A changed run shows both sides side by side, so it is as tall as its
// taller side; a same run's two counts are equal.
function rowsOf(runs: Int32Array, index: number): number {
  const run = runAt(runs, index)
  return run.isSame ? run.leftCount : Math.max(run.leftCount, run.rightCount)
}

// An alignment indexed by display row.
export function buildRowPlan(given: unknown): RowPlan {
  const runs = packedOf(given)
  const count = Math.floor(runs.length / 5)
  const starts = new Int32Array(count + 1)
  let total = 0
  for (let index = 0; index < count; index += 1) {
    total += rowsOf(runs, index)
    starts[index + 1] = total
  }
  return { runs, starts, total, count }
}

import type { RowPlan } from './RowPlan'
import { runStartRow } from './runStartRow'

// The run a display row is in, or -1 for a row outside the comparison.
export function runIndexAt(plan: RowPlan, row: number): number {
  if (!(row >= 0) || row >= plan.total) return -1
  let [low, high] = [0, plan.count - 1]
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (runStartRow(plan, middle) <= row) low = middle
    else high = middle - 1
  }
  return low
}

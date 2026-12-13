import type { RowPlan } from './RowPlan'

// The display row where a run begins: what a jump to the next change
// needs.
export function runStartRow(plan: RowPlan, runIndex: number): number {
  return plan.starts[runIndex] ?? 0
}

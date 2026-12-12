import type { RowPlan } from './RowPlan'
import { runAt } from './runAt'
import { runStartRow } from './runStartRow'

// The display row each changed block begins at, capped so that a
// comparison with a million changes still gives a list that can be walked.
export function changeRows(plan: RowPlan, limit = 5000): number[] {
  const rows: number[] = []
  for (let index = 0; index < plan.count && rows.length < limit; index += 1) {
    if (!runAt(plan.runs, index).isSame) rows.push(runStartRow(plan, index))
  }
  return rows
}

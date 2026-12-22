import type { RowPlan } from './RowPlan'
import { runAt } from './runAt'
import { runIndexAt } from './runIndexAt'
import { runStartRow } from './runStartRow'
import type { StreamRow } from './StreamRow'

function statusOf(isSame: boolean, row: Omit<StreamRow, 'status'>): StreamRow['status'] {
  if (isSame) return 'same'
  if (row.leftLine !== null && row.rightLine !== null) return 'chg'
  return row.leftLine === null ? 'ins' : 'del'
}

function rowInRun(...[plan, runIndex, offset]: [RowPlan, number, number]): StreamRow {
  const run = runAt(plan.runs, runIndex)
  const leftLine = offset < run.leftCount ? run.leftStart + offset : null
  const rightLine = offset < run.rightCount ? run.rightStart + offset : null
  return { status: statusOf(run.isSame, { leftLine, rightLine }), leftLine, rightLine }
}

// Display rows from one up to another, each as the line of either side and
// what the row is.
export function rowsIn(...[plan, from, until]: [RowPlan, number, number]): StreamRow[] {
  const [start, end] = [Math.max(0, from), Math.min(plan.total, until)]
  const rows: StreamRow[] = []
  let run = runIndexAt(plan, start)
  for (let row = start; row < end; row += 1) {
    // Runs follow one another, so walking on beats a search for each row.
    while (run + 1 < plan.count && runStartRow(plan, run + 1) <= row) run += 1
    rows.push(rowInRun(plan, run, row - runStartRow(plan, run)))
  }
  return rows
}

// An alignment indexed for reaching any display row without ever laying
// them all out: a streamed comparison can be millions of rows long.
export interface RowPlan {
  // Quintuples: same, left start, left count, right start, right count.
  readonly runs: Int32Array
  // The first display row of each run, and the total after the last.
  readonly starts: Int32Array
  readonly total: number
  readonly count: number
}

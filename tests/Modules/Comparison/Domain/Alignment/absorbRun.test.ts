import { describe, expect, it } from 'vitest'
import { absorbRun } from '../../../../../src/Modules/Comparison/Domain/Alignment/absorbRun'
import type { Run } from '../../../../../src/Modules/Comparison/Domain/Alignment/AlignmentPart'

const sameRun = (leftStart: number, count: number): Run => ({
  kind: 'same',
  leftStart,
  rightStart: leftStart,
  count
})

const diffRun = (leftStart: number, leftCount: number, rightCount: number): Run => ({
  kind: 'diff',
  leftStart,
  leftCount,
  rightStart: leftStart,
  rightCount
})

function runsOf(...parts: Run[]): Run[] {
  const runs: Run[] = []
  for (const part of parts) absorbRun(runs, part)
  return runs
}

describe('a run added to the runs so far', () => {
  it('grows the last run where both are unchanged lines that touch', () => {
    expect(runsOf(sameRun(0, 2), sameRun(2, 3))).toEqual([sameRun(0, 5)])
  })

  it('grows the last run on both sides where both are changes that touch', () => {
    expect(runsOf(diffRun(4, 1, 2), diffRun(5, 3, 1))).toEqual([diffRun(4, 4, 3)])
  })

  it('stays its own run after one of another kind, or one it does not touch', () => {
    expect(runsOf(sameRun(0, 2), diffRun(2, 1, 1), sameRun(3, 1))).toHaveLength(3)
    expect(runsOf(sameRun(0, 2), sameRun(3, 1))).toEqual([sameRun(0, 2), sameRun(3, 1)])
    expect(runsOf(diffRun(0, 2, 0), diffRun(3, 1, 1))).toHaveLength(2)
  })
})

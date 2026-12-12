import { describe, expect, it } from 'vitest'
import { type Alignment, alignmentOf } from './coreSubject'

const numberedLines = (count: number, prefix = 'line '): string[] =>
  Array.from({ length: count }, (_unused, line) => `${prefix}${line.toString()}`)

// What the viewer depends on: read in order, the runs take every line of
// both sides exactly once, and a run said to be the same really is.
function expectCovers(
  ...[told, left, right]: [Alignment, readonly string[], readonly string[]]
): void {
  let leftAt = 0
  let rightAt = 0
  for (const run of told.runs) {
    expect([run.leftStart, run.rightStart]).toEqual([leftAt, rightAt])
    expect(Math.max(run.leftCount, run.rightCount)).toBeGreaterThan(0)
    if (run.isSame)
      expect(left.slice(run.leftStart, run.leftStart + run.leftCount)).toEqual(
        right.slice(run.rightStart, run.rightStart + run.rightCount)
      )
    leftAt += run.leftCount
    rightAt += run.rightCount
  }
  expect([leftAt, rightAt]).toEqual([left.length, right.length])
}

// The matched lines of a textbook LCS, to hold the alignment to the best one
// on inputs small enough to compute both.
function lcsLength(left: readonly string[], right: readonly string[]): number {
  let below = new Uint32Array(right.length + 1)
  for (const line of left.toReversed()) {
    const cells = new Uint32Array(right.length + 1)
    for (let column = right.length - 1; column >= 0; column -= 1) {
      cells[column] = lcsCell(line === right[column], below, cells, column)
    }
    below = cells
  }
  return below[0] ?? 0
}

function lcsCell(
  ...[isSame, below, cells, column]: [boolean, Uint32Array, Uint32Array, number]
): number {
  if (isSame) return (below[column + 1] ?? 0) + 1
  return Math.max(below[column] ?? 0, cells[column + 1] ?? 0)
}

const matchedIn = (told: Alignment): number =>
  told.runs.reduce((total, run) => total + (run.isSame ? run.leftCount : 0), 0)

describe('aligning two files by digest', () => {
  it('has no runs for two empty files', () => {
    expect(alignmentOf([], [])).toEqual({
      runs: [],
      packedLength: 0,
      additions: 0,
      deletions: 0,
      isApproximate: false
    })
  })

  it('makes one same run of identical files, five numbers long', () => {
    const lines = ['a', 'b', 'c']
    expect(alignmentOf(lines, lines)).toMatchObject({
      runs: [{ isSame: true, leftStart: 0, leftCount: 3, rightStart: 0, rightCount: 3 }],
      packedLength: 5,
      additions: 0,
      deletions: 0
    })
    expect(alignmentOf(numberedLines(200, 'u'), numberedLines(200, 'u')).runs).toHaveLength(1)
  })

  it('reads an empty side as all insertion, or all deletion', () => {
    expect(alignmentOf([], ['a', 'b'])).toMatchObject({
      runs: [{ isSame: false, leftStart: 0, leftCount: 0, rightStart: 0, rightCount: 2 }],
      additions: 2,
      deletions: 0
    })
    expect(alignmentOf(['a', 'b'], [])).toMatchObject({
      runs: [{ isSame: false, leftStart: 0, leftCount: 2, rightStart: 0, rightCount: 0 }],
      additions: 0,
      deletions: 2
    })
  })

  it('isolates one changed line between what is equal around it', () => {
    const told = alignmentOf(['a', 'b', 'c', 'd'], ['a', 'B', 'c', 'd'])
    expect(told).toMatchObject({
      runs: [
        { isSame: true, leftStart: 0, leftCount: 1, rightStart: 0, rightCount: 1 },
        { isSame: false, leftStart: 1, leftCount: 1, rightStart: 1, rightCount: 1 },
        { isSame: true, leftStart: 2, leftCount: 2, rightStart: 2, rightCount: 2 }
      ],
      additions: 1,
      deletions: 1,
      isApproximate: false
    })
  })

  it('finds an insertion or a deletion in the middle without dragging the tail out of line', () => {
    const inserted = alignmentOf(['a', 'b', 'c'], ['a', 'x', 'b', 'c'])
    expect(inserted.runs).toEqual([
      { isSame: true, leftStart: 0, leftCount: 1, rightStart: 0, rightCount: 1 },
      { isSame: false, leftStart: 1, leftCount: 0, rightStart: 1, rightCount: 1 },
      { isSame: true, leftStart: 1, leftCount: 2, rightStart: 2, rightCount: 2 }
    ])
    const deleted = alignmentOf(['a', 'x', 'b', 'c'], ['a', 'b', 'c'])
    expect(deleted).toMatchObject({ additions: 0, deletions: 1 })
    expect(matchedIn(deleted)).toBe(3)
  })

  it('pairs a replaced block, so both sides sit on the same rows', () => {
    const left = ['keep', 'one', 'two', 'keep2']
    const right = ['keep', 'uno', 'dos', 'tres', 'keep2']
    const told = alignmentOf(left, right)
    expect(told.runs[1]).toEqual({
      isSame: false,
      leftStart: 1,
      leftCount: 2,
      rightStart: 1,
      rightCount: 3
    })
    expect(told).toMatchObject({ additions: 3, deletions: 2 })
    expectCovers(told, left, right)
  })

  it('matches an exact LCS on small inputs', () => {
    let seed = 12345
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 0x80000000
      return seed / 0x7fffffff
    }
    const pick = (count: number): string[] =>
      Array.from({ length: count }, () => 'abcdefgh'[Math.floor(random() * 8)] ?? 'a')
    for (let trial = 0; trial < 60; trial += 1) {
      const left = pick(2 + Math.floor(random() * 14))
      const right = pick(2 + Math.floor(random() * 14))
      const told = alignmentOf(left, right)
      expectCovers(told, left, right)
      expect(matchedIn(told)).toBe(lcsLength(left, right))
    }
  })

  it('covers every line of a long file with scattered edits, exactly', () => {
    const left = numberedLines(4000)
    const right = left.slice()
    right[10] = 'changed'
    right.splice(2000, 0, 'inserted a', 'inserted b')
    right.splice(3500, 3)
    const told = alignmentOf(left, right)
    expectCovers(told, left, right)
    expect(told).toMatchObject({ additions: 3, deletions: 4, isApproximate: false })
  })
})

describe('aligning what an exact comparison cannot afford', () => {
  it('anchors on lines that occur once on each side', () => {
    const filler = Array.from({ length: 50 }, (_unused, line) => `x${(line % 3).toString()}`)
    const left = [...filler, 'MARK-A', ...filler, 'MARK-B', ...filler]
    const right = [...filler, 'MARK-A', ...filler, 'inserted', 'MARK-B', ...filler]
    const told = alignmentOf(left, right, { lcsBudget: 1 })
    expectCovers(told, left, right)
    expect(told).toMatchObject({ additions: 1, deletions: 0, isApproximate: false })
  })

  it('never lets anchors cross: lines that swapped places are not both kept', () => {
    const left = ['same', 'first', 'second', 'same']
    const right = ['same', 'second', 'first', 'same']
    const told = alignmentOf(left, right, { lcsBudget: 1 })
    expectCovers(told, left, right)
    expect(matchedIn(told)).toBe(3)
  })

  it('anchors a large file with an insertion and an edit', () => {
    const left = numberedLines(60_000)
    const right = left.slice()
    right.splice(30_000, 0, 'inserted')
    right[50_000] = 'edited'
    const told = alignmentOf(left, right)
    expectCovers(told, left, right)
    expect(told).toMatchObject({ additions: 2, deletions: 1, isApproximate: false })
  })

  it('falls back to aligning by row, and says so, where nothing anchors', () => {
    const left = Array.from({ length: 40 }, (_unused, line) => (line % 2 === 1 ? 'a' : 'b'))
    const right = Array.from({ length: 30 }, (_unused, line) => (line % 2 === 1 ? 'b' : 'a'))
    const told = alignmentOf(left, right, { lcsBudget: 0 })
    expect(told).toMatchObject({
      runs: [{ isSame: false, leftStart: 0, leftCount: 40, rightStart: 0, rightCount: 30 }],
      isApproximate: true
    })
  })

  it('stops subdividing once the run budget is spent, still covering both sides', () => {
    const left = numberedLines(600, 'l')
    const right = left.map((line, row) => (row % 2 === 1 ? line : `r${row.toString()}`))
    const told = alignmentOf(left, right, { lcsBudget: 0, maxRuns: 8 })
    expect(told.isApproximate).toBe(true)
    expectCovers(told, left, right)
    expect(told.runs.length).toBeLessThan(20)
    expect(alignmentOf(left, right, { lcsBudget: 0 }).runs.length).toBeGreaterThan(500)
  })
})

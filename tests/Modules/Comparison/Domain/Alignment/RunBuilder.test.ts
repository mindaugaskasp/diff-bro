import { describe, expect, it } from 'vitest'
import { RunBuilder } from '../../../../../src/Modules/Comparison/Domain/Alignment/RunBuilder'

const REGION = { leftStart: 10, leftEnd: 14, rightStart: 20, rightEnd: 24 }

describe('RunBuilder', () => {
  it('joins consecutive kept lines into one run, placed by the region', () => {
    const builder = new RunBuilder(REGION)
    for (let line = 0; line < 4; line += 1) builder.keep(line, line)
    expect(builder.finish(4, 4)).toEqual([
      { kind: 'same', leftStart: 10, rightStart: 20, count: 4 }
    ])
  })

  it('joins removals and insertions that follow each other into one differing run', () => {
    const builder = new RunBuilder(REGION)
    builder.keep(0, 0)
    builder.remove(1, 1)
    builder.insert(2, 1)
    builder.insert(2, 2)
    builder.keep(2, 3)
    expect(builder.finish(3, 4)).toEqual([
      { kind: 'same', leftStart: 10, rightStart: 20, count: 1 },
      { kind: 'diff', leftStart: 11, leftCount: 1, rightStart: 21, rightCount: 2 },
      { kind: 'same', leftStart: 12, rightStart: 23, count: 1 },
      { kind: 'diff', leftStart: 13, leftCount: 1, rightStart: 24, rightCount: 0 }
    ])
  })

  it('adds what is left of either side to a differing run already open', () => {
    const builder = new RunBuilder(REGION)
    builder.remove(0, 0)
    expect(builder.finish(1, 0)).toEqual([
      { kind: 'diff', leftStart: 10, leftCount: 4, rightStart: 20, rightCount: 4 }
    ])
  })

  it('builds nothing for a region with no line', () => {
    const empty = { leftStart: 3, leftEnd: 3, rightStart: 5, rightEnd: 5 }
    expect(new RunBuilder(empty).finish(0, 0)).toEqual([])
  })
})

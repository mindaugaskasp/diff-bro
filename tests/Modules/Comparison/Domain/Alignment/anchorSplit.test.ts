import { describe, expect, it } from 'vitest'
import { anchorSplit } from '../../../../../src/Modules/Comparison/Domain/Alignment/anchorSplit'

const REGION = { leftStart: 0, leftEnd: 6, rightStart: 0, rightEnd: 7 }

describe('a region cut at its anchors', () => {
  it('has no gap before an anchor on its first lines, nor after one on its last', () => {
    const anchors = { pairs: [0, 0, 5, 6], chosen: [0, 1] }
    expect(anchorSplit(anchors, REGION)).toEqual([
      { kind: 'same', leftStart: 0, rightStart: 0, count: 1 },
      { kind: 'region', leftStart: 1, leftEnd: 5, rightStart: 1, rightEnd: 6 },
      { kind: 'same', leftStart: 5, rightStart: 6, count: 1 }
    ])
  })

  it('takes anchors on consecutive lines of both sides as one run', () => {
    const anchors = { pairs: [2, 3, 3, 4, 4, 5], chosen: [0, 1, 2] }
    expect(anchorSplit(anchors, REGION)).toEqual([
      { kind: 'region', leftStart: 0, leftEnd: 2, rightStart: 0, rightEnd: 3 },
      { kind: 'same', leftStart: 2, rightStart: 3, count: 3 },
      { kind: 'region', leftStart: 5, leftEnd: 6, rightStart: 6, rightEnd: 7 }
    ])
  })

  it('is the whole region where nothing anchors it', () => {
    expect(anchorSplit({ pairs: [], chosen: [] }, REGION)).toEqual([{ kind: 'region', ...REGION }])
  })
})

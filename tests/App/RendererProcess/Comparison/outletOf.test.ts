import { describe, expect, it } from 'vitest'
import { type OutletState, outletOf } from '../../../../src/App/RendererProcess/Comparison/outletOf'

const NOTHING: OutletState = {
  isTextKept: false,
  isSnippetInFront: false,
  isMergeOpen: false,
  isPaste: false,
  isReady: false,
  hasOneSide: false,
  isReading: false
}

describe('what fills the comparison area', () => {
  it('is the start surface when nothing is loaded', () => {
    expect(outletOf(NOTHING)).toBe('start')
  })

  it.each([
    ['text', { isTextKept: true, isSnippetInFront: true }],
    ['none', { isSnippetInFront: true, isMergeOpen: true }],
    ['merge', { isMergeOpen: true, isPaste: true }],
    ['paste', { isPaste: true, isReady: true }],
    ['viewers', { isReady: true, hasOneSide: true }],
    ['waiting', { hasOneSide: true, isReading: true }],
    ['reading', { isReading: true }]
  ] as const)('is %s, ahead of what follows it', (outlet, flags) => {
    expect(outletOf({ ...NOTHING, ...flags })).toBe(outlet)
  })
})

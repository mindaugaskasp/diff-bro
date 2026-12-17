import { describe, expect, it } from 'vitest'
import { canStepChanges } from '../../../../../src/Modules/Comparison/Domain/ViewOption/canStepChanges'

const TEXT = { isReady: true, mode: 'files', comparableKind: 'text' }

describe('canStepChanges', () => {
  it('is for a text comparison on screen', () => {
    expect(canStepChanges(TEXT)).toBe(true)
  })

  it('is not for a comparison still loading, or its pasted inputs', () => {
    expect(canStepChanges({ ...TEXT, isReady: false })).toBe(false)
    expect(canStepChanges({ ...TEXT, mode: 'paste' })).toBe(false)
    expect(canStepChanges(null)).toBe(false)
  })

  it('is not for a tree, a grid, a diagram or a streamed comparison', () => {
    for (const comparableKind of ['tree', 'grid', 'diagram', 'deps', 'streamed'])
      expect(canStepChanges({ ...TEXT, comparableKind })).toBe(false)
  })
})

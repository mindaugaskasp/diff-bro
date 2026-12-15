import { describe, expect, it } from 'vitest'
import { proposedSides } from '../../../../../src/Modules/Claude/Domain/Proposal/proposedSides'

describe('proposedSides', () => {
  it('reads the two sides, the left named after the proposal', () => {
    expect(proposedSides({ left: 'a', right: 'b', name: 'Before/after' })).toEqual({
      left: 'a',
      right: 'b',
      leftName: 'Before/after'
    })
  })

  it('reads a side that is not text as empty', () => {
    expect(proposedSides({ left: 42, right: null })).toEqual({ left: '', right: '', leftName: '' })
  })
})
